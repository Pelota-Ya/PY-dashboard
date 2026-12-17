'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Phone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmBox } from '@/components/recurring/confirm-box';
import { SkipOtherDate } from '@/components/recurring/skip-other-date';
import { UpcomingDates } from '@/components/recurring/upcoming-dates';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { formatDayShort, formatPhone, formatPrice, localDate } from '@/lib/format';
import { datesRange, endedDates, repeatSummary, timeRange } from '@/lib/recurring';
import { type MoveTarget, moveTargetOf } from '@/lib/recurring-move';
import { recurringService } from '@/lib/services/panel.service';
import type { RecurringBooking } from '@/lib/types/panel';

/** Un turno fijo: horario, cliente, próximas fechas (saltear, cambiar o resolver un choque) y dar de baja. */
export function RecurringDetail({
  clubId,
  rule: r,
  timezone,
  onEdit,
  onMove,
  onEnded,
  onClose,
}: {
  clubId: string;
  rule: RecurringBooking;
  timezone: string;
  onEdit: () => void;
  onMove: (target: MoveTarget) => void;
  /** Se dio de baja con fechas por delante: hay que avisarle al cliente. */
  onEnded: (rule: RecurringBooking, cancelledCount: number) => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [ending, setEnding] = useState(false);
  const end = useMutation({
    mutationFn: () => recurringService.end(clubId, r.id),
    onSuccess: ({ cancelledCount: n }) => {
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
      if (endedDates(r)) return onEnded(r, n);
      toast.success('Turno fijo dado de baja');
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  const range = datesRange(r);
  const title = r.label ?? r.customer.name;
  const booked = r.upcoming.filter((u) => u.status === 'booked').length;
  const today = localDate(new Date().toISOString(), timezone);

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-muted-foreground tabular-nums">
            {repeatSummary(r.dayOfWeek, r.weeksOfMonth)} · {timeRange(r)} · {r.courtName}
          </p>
          <p className="text-sm text-muted-foreground">
            {r.label && `${r.customer.name} · `}
            {r.price === null ? 'Precio de la franja' : formatPrice(r.price)}
            {r.startsOn > today && ` · desde el ${formatDayShort(range.first)}`}
            {range.last && ` · hasta el ${formatDayShort(range.last)}`}
          </p>
        </div>
        <a
          href={`tel:${r.customer.phone}`}
          className="grid size-11 shrink-0 place-items-center rounded-xl border"
          aria-label={`Llamar a ${r.customer.name} (${formatPhone(r.customer.phone)})`}
        >
          <Phone className="size-5" aria-hidden />
        </a>
      </div>

      <Button size="md" variant="ghost" className="mt-3 w-full" onClick={onEdit}>
        <Pencil aria-hidden /> Editar día, hora, cliente o precio
      </Button>

      <UpcomingDates clubId={clubId} rule={r} timezone={timezone} onMove={(u) => onMove(moveTargetOf(r, u))} />
      <SkipOtherDate key={r.id} clubId={clubId} rule={r} today={today} />

      {ending ? (
        <ConfirmBox
          title={`¿Dar de baja el turno fijo de ${title}?`}
          detail={
            booked === 0
              ? 'Deja de agendarse. No se borra nada.'
              : `Deja de agendarse y se ${booked === 1 ? 'cancela su próxima fecha' : `cancelan sus ${booked} próximas fechas`}. Después te dejamos el aviso listo para mandarle por WhatsApp.`
          }
          confirmLabel="Sí, dar de baja"
          pending={end.isPending}
          onConfirm={() => end.mutate()}
          onCancel={() => setEnding(false)}
        />
      ) : (
        <Button size="md" variant="ghost" className="mt-3 w-full text-destructive" onClick={() => setEnding(true)}>
          Dar de baja
        </Button>
      )}
    </Sheet>
  );
}
