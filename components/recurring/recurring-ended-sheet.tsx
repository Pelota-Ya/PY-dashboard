import { NotifyChange } from '@/components/recurring/notify-change';
import { Sheet } from '@/components/sheet';
import { formatDayShort, formatTime } from '@/lib/format';
import { endedDates, weekdayPlural } from '@/lib/recurring';
import type { RecurringBooking } from '@/lib/types/panel';
import { recurringCancelledNotice } from '@/lib/whatsapp';

/**
 * Después de dar de baja un turno fijo: el WhatsApp con el aviso ya escrito. Vive fuera del detalle porque el turno
 * dado de baja sale de la lista y el detalle se cierra solo.
 */
export function RecurringEndedSheet({
  rule: r,
  cancelledCount: n,
  club,
  timezone,
  onClose,
}: {
  rule: RecurringBooking;
  cancelledCount: number;
  club: { name: string; slug: string } | undefined;
  timezone: string;
  onClose: () => void;
}) {
  const dates = endedDates(r);
  if (!dates) return null;
  const { first, usual } = dates;
  return (
    <Sheet title={r.label ?? r.customer.name} onClose={onClose}>
      <NotifyChange
        title={`Turno fijo dado de baja.${n === 0 ? '' : ` Se ${n === 1 ? 'canceló 1 fecha' : `cancelaron ${n} fechas`}.`}`}
        customer={r.customer}
        message={recurringCancelledNotice({
          customerName: r.customer.name,
          clubName: club?.name ?? '',
          weekday: weekdayPlural(usual.startsAt, timezone),
          time: formatTime(usual.startsAt, timezone),
          courtName: r.courtName,
          from: formatDayShort(first.date),
        })}
        clubSlug={club?.slug}
        onDone={onClose}
      />
    </Sheet>
  );
}
