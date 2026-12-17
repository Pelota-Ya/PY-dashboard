'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, MessageCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button, buttonVariants, Card, SectionLabel } from '@/components/ui-pasto';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import { weekdayPlural } from '@/lib/recurring';
import { recurringRequestService } from '@/lib/services/panel.service';
import type { PanelBooking, PanelCourt } from '@/lib/types/panel';
import { playerWhatsappUrl, recurringNotice } from '@/lib/whatsapp';

type Answered = { booking: PanelBooking; kind: 'approved' | 'rejected' };

/**
 * Pedidos de "este horario todas las semanas" que hicieron los jugadores al reservar por la web. Al responder, queda
 * el WhatsApp con el mensaje ya escrito para avisarle al jugador.
 */
export function RecurringRequests({
  clubId,
  clubName,
  clubSlug,
  courts,
  timezone,
}: {
  clubId: string;
  clubName: string;
  clubSlug: string;
  courts: PanelCourt[];
  timezone: string;
}) {
  const list = useQuery({
    queryKey: ['recurring-requests', clubId],
    queryFn: () => recurringRequestService.pending(clubId),
  });
  const [answered, setAnswered] = useState<Answered[]>([]);
  const pending = (list.data ?? []).filter((b) => !answered.some((a) => a.booking.id === b.id));
  if (pending.length === 0 && answered.length === 0) return null;

  return (
    <section aria-labelledby="recurring-requests">
      <SectionLabel id="recurring-requests">Pedidos desde la web</SectionLabel>
      <div className="flex flex-col gap-3">
        {answered.map((a) => (
          <AnsweredNotice
            key={a.booking.id}
            {...a}
            clubName={clubName}
            clubSlug={clubSlug}
            timezone={timezone}
            onDone={() => setAnswered((list) => list.filter((x) => x.booking.id !== a.booking.id))}
          />
        ))}
        {pending.map((b) => (
          <RequestCard
            key={b.id}
            clubId={clubId}
            booking={b}
            courtName={courts.find((c) => c.id === b.courtId)?.name ?? ''}
            timezone={timezone}
            onAnswered={(kind, booking) => setAnswered((list) => [...list, { kind, booking }])}
          />
        ))}
      </div>
    </section>
  );
}

function RequestCard({
  clubId,
  booking: b,
  courtName,
  timezone: tz,
  onAnswered,
}: {
  clubId: string;
  booking: PanelBooking;
  courtName: string;
  timezone: string;
  onAnswered: (kind: Answered['kind'], booking: PanelBooking) => void;
}) {
  const qc = useQueryClient();
  // Un doble toque rápido no manda dos pedidos (el botón se deshabilita recién al volver a dibujar).
  const sending = useRef(false);
  const once = (fn: () => void) => {
    if (sending.current) return;
    sending.current = true;
    fn();
  };
  const release = () => {
    sending.current = false;
  };
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['recurring-requests', clubId] });
    void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
    void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
  };
  const approve = useMutation({
    mutationFn: () => recurringRequestService.approve(clubId, b.id),
    onSettled: release,
    onSuccess: ({ booking }) => {
      onAnswered('approved', booking);
      refresh();
      toast.success('Listo, quedó como turno fijo');
    },
  });
  const reject = useMutation({
    mutationFn: () => recurringRequestService.reject(clubId, b.id),
    onSettled: release,
    onSuccess: (booking) => {
      onAnswered('rejected', booking);
      refresh();
    },
  });
  const error = approve.error ?? reject.error;
  const busy = approve.isPending || reject.isPending;
  const name = b.customer?.name ?? b.submittedName ?? 'Cliente';
  const tier = b.customer?.tier;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-bold">{name}</p>
        {tier === 'new' && (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[12px] font-semibold text-primary">Nuevo</span>
        )}
        {tier === 'blocked' && (
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[12px] font-semibold text-destructive">
            Bloqueado
          </span>
        )}
      </div>
      <p className="mt-1 text-sm">
        Quiere los <b>{weekdayPlural(b.startsAt, tz)}</b> de {formatTime(b.startsAt, tz)} a {formatTime(b.endsAt, tz)}
        {courtName && ` en ${courtName}`}.
      </p>
      <p className="text-[13px] text-muted-foreground">
        Ya reservó el {formatDayShort(localDate(b.startsAt, tz))}: si lo hacés fijo, es la primera fecha.
      </p>
      {b.nameMismatch && b.submittedName && (
        <p className="mt-2 flex gap-2 text-[13px]">
          <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Reservó como «{b.submittedName}», pero ese celular lo tenés como «{name}». Confirmá con quién hablás antes
            de dejárselo fijo.
          </span>
        </p>
      )}
      {tier === 'blocked' && (
        <p className="mt-2 text-[13px] text-muted-foreground">
          Este número está bloqueado: para hacerlo fijo, primero desbloquealo desde la agenda.
        </p>
      )}
      {tier === 'new' && !b.nameMismatch && (
        <p className="mt-2 text-[13px] text-muted-foreground">Nunca jugó en el club: si querés, escribile antes.</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error.message}
        </p>
      )}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <Button size="md" disabled={busy || tier === 'blocked'} onClick={() => once(() => approve.mutate())}>
          {approve.isPending ? 'Guardando…' : 'Hacerlo fijo'}
        </Button>
        <Button size="md" variant="ghost" disabled={busy} onClick={() => once(() => reject.mutate())}>
          No
        </Button>
      </div>
    </Card>
  );
}

function AnsweredNotice({
  booking: b,
  kind,
  clubName,
  clubSlug,
  timezone: tz,
  onDone,
}: Answered & { clubName: string; clubSlug: string; timezone: string; onDone: () => void }) {
  const name = b.customer?.name ?? b.submittedName ?? '';
  const href = playerWhatsappUrl(
    b.customer?.phone,
    recurringNotice(kind, {
      customerName: name,
      clubName,
      weekday: weekdayPlural(b.startsAt, tz),
      time: formatTime(b.startsAt, tz),
      day: formatDayShort(localDate(b.startsAt, tz)),
    }),
    clubSlug,
  );
  return (
    <div role="status" className="rounded-[var(--radius)] border border-primary/30 bg-secondary p-3.5">
      <p className="font-semibold">{kind === 'approved' ? 'Quedó como turno fijo' : 'Pedido no aprobado'}</p>
      <p className="text-sm text-muted-foreground">
        {kind === 'approved'
          ? `Avisale a ${name.trim().split(/\s+/)[0]} que ya tiene su horario.`
          : `Avisale a ${name.trim().split(/\s+/)[0]}: el turno de ese día sigue en pie.`}
      </p>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'md' })}>
            <MessageCircle aria-hidden /> Avisarle por WhatsApp
          </a>
        )}
        <Button size="md" variant="ghost" onClick={onDone} className={href ? undefined : 'col-span-2'}>
          Listo
        </Button>
      </div>
    </div>
  );
}
