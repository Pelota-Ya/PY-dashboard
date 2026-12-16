'use client';

import { EntryRow } from '@/components/recurring/entry-row';
import { Sheet } from '@/components/sheet';
import { formatDayLong } from '@/lib/format';
import type { CalendarDay } from '@/lib/recurring-calendar';
import type { MoveTarget } from '@/lib/recurring-move';

/** Los turnos fijos de un día del calendario: saltear, volver a agendar o dar por resuelto un choque. */
export function DaySheet({
  clubId,
  day,
  today,
  timezone,
  onMove,
  onClose,
}: {
  clubId: string;
  day: CalendarDay;
  today: string;
  timezone: string;
  onMove: (target: MoveTarget) => void;
  onClose: () => void;
}) {
  const title = formatDayLong(day.date);
  return (
    <Sheet title={title.charAt(0).toUpperCase() + title.slice(1)} onClose={onClose}>
      <ul className="flex flex-col divide-y border-t">
        {day.entries.map((e) => (
          <EntryRow
            key={e.rule.id}
            clubId={clubId}
            date={day.date}
            entry={e}
            today={today}
            timezone={timezone}
            onMove={onMove}
          />
        ))}
      </ul>
    </Sheet>
  );
}
