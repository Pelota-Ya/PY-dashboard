'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Ban, CalendarCheck, CalendarX } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmBox } from '@/components/recurring/confirm-box';
import { Button } from '@/components/ui-pasto';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import { visibleUpcoming } from '@/lib/recurring';
import { clubService, recurringService } from '@/lib/services/panel.service';
import type { RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

const STATUS = {
  booked: { icon: CalendarCheck, text: 'Agendado', className: 'text-primary' },
  skipped: { icon: CalendarX, text: 'Salteado', className: 'text-muted-foreground' },
  skippedBlocked: {
    icon: Ban,
    text: 'Salteado: la cancha está bloqueada',
    className: 'text-muted-foreground',
  },
  blocked: { icon: Ban, text: 'No se agenda: la cancha está bloqueada', className: 'text-muted-foreground' },
  conflict: {
    icon: AlertTriangle,
    text: 'No se agendó: choca con otra reserva',
    className: 'text-foreground',
  },
} as const;

/** Próximas fechas de un turno fijo, con saltear una fecha, volver a agendarla y resolver los choques. */
export function UpcomingDates({
  clubId,
  rule,
  timezone,
  onMove,
}: {
  clubId: string;
  rule: RecurringBooking;
  timezone: string;
  /** Cambiar solo esa fecha (hora, duración o cancha). */
  onMove: (u: RecurringUpcoming) => void;
}) {
  const qc = useQueryClient();
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const [confirming, setConfirming] = useState<string | null>(null);
  /** El día en que se juega, como lo ve el encargado. */
  const dayOf = (u: RecurringUpcoming) => formatDayShort(localDate(u.startsAt, timezone));
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
    void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
  };
  const skip = useMutation({
    // `date` es la fecha que le toca al turno fijo: una movida a la madrugada empieza al día siguiente.
    mutationFn: (u: RecurringUpcoming) => recurringService.skip(clubId, rule.id, u.date),
    onSuccess: (_, u) => {
      refresh();
      setConfirming(null);
      toast.success(`Salteado el ${dayOf(u)}`);
    },
    onError: (e) => toast.error(e.message),
  });
  const unskip = useMutation({
    mutationFn: (u: RecurringUpcoming) => recurringService.unskip(clubId, rule.id, u.date),
    onSuccess: (_, u) => {
      refresh();
      toast.success(`Agendado de nuevo el ${dayOf(u)}`);
    },
    onError: (e) => {
      // Se ocupó o la bloquearon mientras tanto: la fila muestra cómo quedó.
      refresh();
      toast.error(e.message);
    },
  });
  const resolve = useMutation({
    mutationFn: (conflictId: string) => recurringService.resolveConflict(clubId, conflictId),
    onSuccess: () => {
      refresh();
      toast.success('Listo, ya no se avisa');
    },
    onError: (e) => toast.error(e.message),
  });

  if (!rule.upcoming.length) return <p className="mt-3 text-sm text-muted-foreground">No tiene fechas próximas.</p>;

  return (
    <ul className="mt-3 flex flex-col divide-y border-t">
      {visibleUpcoming(rule).map((u: RecurringUpcoming) => {
        const day = dayOf(u);
        const blockedSkip = u.status === 'skipped' && u.courtBlocked;
        const otherCourt =
          u.moved && u.courtId !== rule.courtId
            ? (courts.data?.find((c) => c.id === u.courtId)?.name ?? 'otra cancha')
            : null;
        const { icon: Icon, text, className } = STATUS[blockedSkip ? 'skippedBlocked' : u.status];
        return (
          <li key={u.startsAt} className="py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={cn('flex min-w-0 items-center gap-2 text-sm', className)}>
                <Icon className="size-5 shrink-0" aria-hidden />
                <span>
                  <b className={cn('text-foreground tabular-nums', u.status === 'skipped' && 'line-through')}>{day}</b>{' '}
                  ·{' '}
                  {u.moved && u.status === 'booked'
                    ? `Cambiado: va a las ${formatTime(u.startsAt, timezone)}`
                    : blockedSkip && otherCourt
                      ? 'Salteado: hay un bloqueo'
                      : text}
                  {otherCourt && ` en ${otherCourt}`}
                </span>
              </p>
              {u.status === 'skipped' && !blockedSkip && (
                <Button size="md" variant="ghost" disabled={unskip.isPending} onClick={() => unskip.mutate(u)}>
                  Volver a agendar<span className="sr-only"> el {day}</span>
                </Button>
              )}
              {u.status !== 'skipped' && confirming !== u.startsAt && (
                <div className="flex flex-wrap gap-2">
                  {u.status === 'conflict' && u.conflictId && (
                    <Button
                      size="md"
                      variant="ghost"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate(u.conflictId!)}
                    >
                      Ya lo resolví
                    </Button>
                  )}
                  <Button size="md" variant="ghost" onClick={() => onMove(u)}>
                    Cambiar<span className="sr-only"> solo el {day}</span>
                  </Button>
                  <Button size="md" variant="ghost" onClick={() => setConfirming(u.startsAt)}>
                    Saltear<span className="sr-only"> el {day}</span>
                  </Button>
                </div>
              )}
            </div>
            {confirming === u.startsAt && (
              <ConfirmBox
                title={`¿Saltear el ${day}?`}
                detail={
                  u.status === 'booked'
                    ? 'Se cancela el turno de ese día y el horario queda libre para reservar online.'
                    : u.status === 'conflict'
                      ? 'Ese día no se agenda y el aviso del choque se va.'
                      : 'Ese día no se agenda, aunque después quites el bloqueo.'
                }
                confirmLabel="Sí, saltear"
                pending={skip.isPending}
                onConfirm={() => skip.mutate(u)}
                onCancel={() => setConfirming(null)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
