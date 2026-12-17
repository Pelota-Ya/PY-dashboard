'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Ban, CalendarCheck, CalendarClock, CalendarX, History, Phone } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmBox } from '@/components/recurring/confirm-box';
import { Button } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { addDays, formatDayShort, formatPhone, formatTime } from '@/lib/format';
import { timeRange } from '@/lib/recurring';
import { type DateStatus, type DayEntry, MAX_DAYS_AHEAD } from '@/lib/recurring-calendar';
import { type MoveTarget, moveTargetOfEntry } from '@/lib/recurring-move';
import { clubService, recurringService } from '@/lib/services/panel.service';
import { cn } from '@/lib/utils';

/**
 * Tras saltear aparece "Volver a agendar" en el mismo lugar que "Sí, saltear" (y al revés):
 * un doble toque deshacía lo que acababa de hacer. Se ignoran toques por este rato,
 * contado desde que la fila ya muestra el estado nuevo.
 */
const TAP_COOLDOWN_MS = 700;

/** Cada estado con ícono y texto (no solo color). */
const STATUS: Record<DateStatus, { icon: typeof CalendarCheck; text: string; className: string }> = {
  booked: { icon: CalendarCheck, text: 'Agendado', className: 'text-primary' },
  future: { icon: CalendarClock, text: 'Se agenda solo más cerca de la fecha', className: 'text-muted-foreground' },
  skipped: { icon: CalendarX, text: 'Salteado', className: 'text-muted-foreground' },
  blocked: { icon: Ban, text: 'No se agenda: la cancha está bloqueada', className: 'text-muted-foreground' },
  conflict: {
    icon: AlertTriangle,
    text: 'No se agendó: choca con otra reserva',
    className: 'text-foreground',
  },
  past: { icon: History, text: 'Ya pasó', className: 'text-muted-foreground' },
};

/** Un turno fijo en una fecha: su estado y saltear, volver a agendar, ya lo resolví o llamar. */
export function EntryRow({
  clubId,
  date,
  entry: e,
  today,
  timezone,
  onOpen,
  onMove,
}: {
  clubId: string;
  date: string;
  entry: DayEntry;
  today: string;
  timezone: string;
  /** Cambiar solo esta fecha (hora, duración o cancha). */
  onMove: (target: MoveTarget) => void;
  /** Abre el turno fijo (sus próximas fechas y dar de baja). */
  onOpen?: () => void;
}) {
  // La API saltea fechas de hasta un año adelante: más allá no se ofrece.
  const canSkip = date <= addDays(today, MAX_DAYS_AHEAD);
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const day = formatDayShort(date);
  // Devuelve la promesa: la acción sigue "pendiente" hasta que la fila se refresca.
  const done = async (message: string) => {
    setConfirming(false);
    toast.success(message);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['recurring', clubId] }),
      qc.invalidateQueries({ queryKey: ['agenda', clubId] }),
      qc.invalidateQueries({ queryKey: ['notifications', clubId] }),
    ]);
  };
  const skip = useMutation({
    mutationFn: () => recurringService.skip(clubId, e.rule.id, date),
    onSuccess: () => done(`Salteado el ${day}`),
  });
  const unskip = useMutation({
    mutationFn: () => recurringService.unskip(clubId, e.rule.id, date),
    onSuccess: () => done(`Agendado de nuevo el ${day}`),
  });
  const resolve = useMutation({
    mutationFn: () => recurringService.resolveConflict(clubId, e.upcoming!.conflictId!),
    onSuccess: () => done('Listo, ya no se avisa'),
  });
  const pending = skip.isPending || unskip.isPending || resolve.isPending;
  const error = skip.error ?? unskip.error ?? resolve.error;
  // El ref frena también dos toques en el mismo frame, antes del re-render; el estado deshabilita los botones.
  const busy = useRef(false);
  const [locked, setLocked] = useState(false);
  const lock = (on: boolean) => {
    busy.current = on;
    setLocked(on);
  };
  const run = (action: typeof skip | typeof unskip | typeof resolve) => {
    if (busy.current) return;
    lock(true);
    // Solo se muestra el error de la última acción.
    skip.reset();
    unskip.reset();
    resolve.reset();
    action.mutate(undefined, {
      onSettled: () => {
        setTimeout(() => lock(false), TAP_COOLDOWN_MS);
      },
    });
  };
  const skippable = canSkip && e.status !== 'skipped' && e.status !== 'past';
  const disabled = pending || locked;
  const { icon: Icon, text, className } = STATUS[e.status];
  const name = e.rule.label ?? e.rule.customer.name;
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const moved = e.status === 'booked' && e.upcoming?.moved ? e.upcoming : null;
  const movedCourt = courts.data?.find((c) => c.id === moved?.courtId)?.name;

  return (
    <li className="py-3" data-status={e.status}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-muted-foreground tabular-nums">
            {moved
              ? `${formatTime(moved.startsAt, timezone)} a ${formatTime(moved.endsAt, timezone)}`
              : timeRange(e.rule)}
            {moved && moved.courtId !== e.rule.courtId
              ? ` · ${movedCourt ?? 'en otra cancha'}`
              : ` · ${e.rule.courtName}`}
          </p>
          <p className={cn('text-lg font-bold break-words', e.status === 'skipped' && 'line-through')}>{name}</p>
        </div>
        <a
          href={`tel:${e.rule.customer.phone}`}
          className="grid size-11 shrink-0 place-items-center rounded-xl border"
          aria-label={`Llamar a ${e.rule.customer.name} (${formatPhone(e.rule.customer.phone)})`}
        >
          <Phone className="size-5" aria-hidden />
        </a>
      </div>
      <p className={cn('mt-0.5 flex items-center gap-2 text-sm', className)}>
        <Icon className="size-5 shrink-0" aria-hidden />
        {moved ? `Cambiado solo este día (siempre: ${timeRange(e.rule)} · ${e.rule.courtName})` : text}
      </p>

      {error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error.message}
          {error instanceof ApiError &&
            error.code === 'RECURRING_CLASH' &&
            ' Liberá ese horario en la Agenda o dejalo salteado.'}
        </p>
      )}

      {confirming && skippable ? (
        <ConfirmBox
          title={`¿Saltear el ${day}?`}
          detail={
            e.status === 'booked'
              ? 'Se cancela el turno de ese día y el horario queda libre para reservar online.'
              : e.status === 'conflict'
                ? 'Ese día no se agenda y el aviso del choque se va.'
                : e.status === 'blocked'
                  ? 'Ese día no se agenda, aunque después quites el bloqueo.'
                  : 'Ese día no se agenda. Si al final vienen, lo podés volver a agendar desde acá.'
          }
          confirmLabel="Sí, saltear"
          pending={skip.isPending}
          onConfirm={() => run(skip)}
          onCancel={() => setConfirming(false)}
        />
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {skippable && (
            <Button
              size="md"
              variant="ghost"
              disabled={disabled}
              onClick={() => onMove(moveTargetOfEntry(e, date, timezone))}
            >
              Cambiar
              <span className="sr-only">
                {' '}
                solo el {day} de {name}
              </span>
            </Button>
          )}
          {skippable && (
            <Button size="md" variant="ghost" disabled={disabled} onClick={() => !busy.current && setConfirming(true)}>
              Saltear
              <span className="sr-only">
                {' '}
                {name} el {day}
              </span>
            </Button>
          )}
          {e.status === 'conflict' && e.upcoming?.conflictId && (
            <Button size="md" variant="ghost" disabled={disabled} onClick={() => run(resolve)}>
              Ya lo resolví
            </Button>
          )}
          {e.status === 'skipped' && (
            <Button size="md" disabled={disabled} onClick={() => run(unskip)}>
              {unskip.isPending ? 'Un momento…' : 'Volver a agendar'}
              <span className="sr-only">
                {' '}
                {name} el {day}
              </span>
            </Button>
          )}
          {onOpen && (
            <Button size="md" variant="ghost" className="ml-auto" disabled={disabled} onClick={onOpen}>
              Ver turno fijo<span className="sr-only"> de {name}</span>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
