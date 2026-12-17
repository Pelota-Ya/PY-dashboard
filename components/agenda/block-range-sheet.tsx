'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { BlockRangeFields } from '@/components/agenda/block-range-fields';
import { NotifyPlayersSheet } from '@/components/agenda/notify-players-sheet';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { useReveal } from '@/hooks/use-reveal';
import { ApiError } from '@/lib/api-client';
import { blockSummary, confirmLabel, coveredLine } from '@/lib/block-range';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { PlayerToNotify } from '@/lib/notify-players';
import { blockRangeSchema, toBlockRangeInput, type BlockRangeForm } from '@/lib/schemas/block-range';
import { blocksService } from '@/lib/services/panel.service';
import type { BlockRangeInput, BlockRangePreview, PanelBooking } from '@/lib/types/panel';

/**
 * "Bloquear varios" (lluvia, feriado, vacaciones): elegir canchas y días → revisar qué turnos se cancelan →
 * confirmar → avisar a esos jugadores. Si mientras revisaba entró un turno nuevo, la API no guarda nada
 * (BLOCK_PREVIEW_STALE) y la lista se actualiza para que lo vea antes de confirmar.
 */
export function BlockRangeSheet({
  clubId,
  clubName,
  clubSlug,
  courts,
  timezone,
  today,
  date,
  onClose,
}: {
  clubId: string;
  clubName: string;
  clubSlug: string | undefined;
  courts: { id: string; name: string }[];
  timezone: string;
  today: string;
  /** Día que se estaba mirando: arranca ahí. */
  date: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const start = date < today ? today : date;
  const form = useForm<BlockRangeForm, unknown, z.output<typeof blockRangeSchema>>({
    mode: 'onTouched',
    resolver: zodResolver(blockRangeSchema),
    defaultValues: {
      courtIds: courts.map((c) => c.id),
      fromDate: start,
      toDate: start,
      allDay: true,
      startTime: '',
      endTime: '',
      reason: '',
    },
  });
  const [review, setReview] = useState<{ input: BlockRangeInput; preview: BlockRangePreview } | null>(null);
  // Leído en el render: react-hook-form solo calcula isDirty si alguien lo lee mientras renderiza.
  const { isDirty } = form.formState;
  const [confirming, setConfirming] = useState(false);
  const [staleNotice, setStaleNotice] = useState(false);
  const [cancelled, setCancelled] = useState<PanelBooking[] | null>(null);
  const confirmBox = useReveal(confirming);
  // Un doble toque mandaba dos pedidos: `disabled` llega tarde, el ref no.
  const sent = useRef(false);
  // Al volver de la revisión con un error (otro encargado bloqueó todo), el aviso queda abajo de todo: se lo trae a la
  // vista para que se entienda por qué volvió.
  const errorRef = useRef<HTMLParagraphElement>(null);
  const courtName = (id: string) => courts.find((c) => c.id === id)?.name ?? '';
  const backToForm = () => {
    if (create.isPending) return;
    setReview(null);
    setConfirming(false);
    setStaleNotice(false);
  };
  const closeForm = () => {
    if (isDirty && !window.confirm('Perdés lo que cargaste. ¿Salir sin bloquear?')) return;
    onClose();
  };

  const preview = useMutation({
    mutationFn: (input: BlockRangeInput) => blocksService.preview(clubId, input),
    onSuccess: (p, input) => setReview({ input, preview: p }),
    // Si falla volver a revisar (después de un turno nuevo), la lista vieja ya no vale: vuelve al formulario con el error.
    onError: () => setReview(null),
  });
  useEffect(() => {
    if (preview.error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [preview.error]);
  const create = useMutation({
    mutationFn: (r: { input: BlockRangeInput; preview: BlockRangePreview }) =>
      blocksService.create(
        clubId,
        r.input,
        r.preview.affected.map((b) => b.id),
      ),
    onSettled: () => {
      sent.current = false;
    },
    onSuccess: (r) => {
      for (const key of ['agenda', 'alerts', 'recurring', 'notifications'])
        void qc.invalidateQueries({ queryKey: [key, clubId] });
      toast.success(r.created === 1 ? 'Listo: 1 bloqueo cargado' : `Listo: ${r.created} bloqueos cargados`);
      const withPhone = r.cancelled.filter((b) => b.customer);
      if (withPhone.length) setCancelled(withPhone);
      else onClose();
    },
    onError: (e: Error, r) => {
      if (e instanceof ApiError && e.code === 'BLOCK_PREVIEW_STALE') {
        // La agenda de atrás también tiene que mostrar el turno que entró.
        void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
        setConfirming(false);
        setStaleNotice(true);
        preview.mutate(r.input);
      }
    },
  });

  if (cancelled) {
    const players: PlayerToNotify[] = cancelled.map((b) => ({
      id: b.id,
      name: b.customer!.name,
      phone: b.customer!.phone,
      startsAt: b.startsAt,
      courtName: courtName(b.courtId),
    }));
    return <NotifyPlayersSheet players={players} clubName={clubName} clubSlug={clubSlug} timezone={timezone} onClose={onClose} />;
  }

  if (review) {
    const { input, preview: p } = review;
    const affected = p.affected;
    const covered = p.recurring ?? [];
    return (
      // "Atrás" (o la X) en la revisión vuelve al formulario, como "Cambiar algo": no se pierde lo cargado.
      <Sheet title="Revisá el bloqueo" onClose={backToForm}>
        <div className="flex flex-col gap-4">
          <div>
            <p className="font-semibold">
              {blockSummary({
                courts: p.courtIds.length,
                totalCourts: courts.length,
                fromDate: p.fromDate,
                toDate: p.toDate,
                allDay: input.allDay,
                startTime: input.startTime,
                endTime: input.endTime,
              })}
            </p>
            <p className="text-sm text-muted-foreground">Motivo: {input.reason}</p>
          </div>

          {staleNotice && (
            <p role="alert" className="rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3 text-sm">
              Entró un turno nuevo en ese rango. Revisá la lista de nuevo.
            </p>
          )}

          {affected.length === 0 ? (
            <p className="text-sm">No hay turnos en ese rango: no se cancela nada.</p>
          ) : (
            <div className="rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3 text-sm">
              <p className="font-semibold">
                {affected.length === 1 ? 'Se cancela 1 turno:' : `Se cancelan ${affected.length} turnos:`}
              </p>
              <ul className="mt-1 flex flex-col gap-0.5 tabular-nums">
                {affected.map((b) => (
                  <li key={b.id}>
                    {formatDayShort(localDate(b.startsAt, timezone))} · {formatTime(b.startsAt, timezone)} ·{' '}
                    {courtName(b.courtId)} · {b.customer?.name ?? 'Sin nombre'}
                  </li>
                ))}
              </ul>
              <p className="mt-2">Después te dejamos avisarles por WhatsApp.</p>
            </div>
          )}

          {covered.length > 0 && (
            <div className="rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3 text-sm">
              <p className="font-semibold">
                {covered.length === 1 ? 'Choca con 1 turno fijo:' : `Choca con ${covered.length} turnos fijos:`}
              </p>
              <ul className="mt-1 flex flex-col gap-1.5 tabular-nums">
                {covered.map((r) => (
                  <li key={`${r.recurringBookingId}-${r.courtId}`}>{coveredLine(r, courtName(r.courtId))}</li>
                ))}
              </ul>
              <p className="mt-2">
                Esas fechas todavía no están en la agenda. Si bloqueás, no se van a agendar: avisales vos.
              </p>
            </div>
          )}

          {create.error && !(create.error instanceof ApiError && create.error.code === 'BLOCK_PREVIEW_STALE') && (
            <p
              role="alert"
              className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
            >
              {create.error.message}
            </p>
          )}

          {confirming ? (
            <div
              ref={confirmBox.box}
              className="scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3.5"
            >
              <p className="font-semibold">
                {affected.length === 1
                  ? '¿Bloquear y cancelar 1 turno?'
                  : `¿Bloquear y cancelar ${affected.length} turnos?`}
              </p>
              <p className="text-sm text-muted-foreground">
                Los turnos cancelados no vuelven si después lo desbloqueás.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  size="md"
                  variant="danger"
                  disabled={create.isPending || preview.isPending}
                  onClick={() => {
                    if (sent.current) return;
                    sent.current = true;
                    create.mutate(review);
                  }}
                >
                  {create.isPending ? 'Bloqueando…' : 'Sí, bloquear'}
                </Button>
                <Button ref={confirmBox.safe} size="md" variant="ghost" onClick={() => setConfirming(false)}>
                  No, volver
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                variant={affected.length ? 'danger' : 'primary'}
                disabled={create.isPending || preview.isPending}
                onClick={() => {
                  if (affected.length) return setConfirming(true);
                  if (sent.current) return;
                  sent.current = true;
                  create.mutate(review);
                }}
              >
                {preview.isPending ? 'Revisando…' : create.isPending ? 'Bloqueando…' : confirmLabel(affected.length)}
              </Button>
              <Button variant="ghost" disabled={create.isPending} onClick={backToForm}>
                Cambiar algo
              </Button>
            </div>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Bloquear varios" onClose={closeForm}>
      <form
        onSubmit={form.handleSubmit((v) => preview.mutate(toBlockRangeInput(v)))}
        className="flex flex-col gap-4"
        noValidate
      >
        <p className="text-sm text-muted-foreground">
          Para la lluvia, un feriado o las vacaciones. Antes de guardar te mostramos qué turnos se cancelan.
        </p>
        <BlockRangeFields form={form} courts={courts} today={today} />
        {preview.error && (
          <p
            ref={errorRef}
            role="alert"
            className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
          >
            {preview.error.message}
          </p>
        )}
        <Button type="submit" disabled={preview.isPending}>
          {preview.isPending ? 'Revisando…' : 'Revisar'}
        </Button>
      </form>
    </Sheet>
  );
}
