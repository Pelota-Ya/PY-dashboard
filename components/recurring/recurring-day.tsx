'use client';

import { useEffect, useRef } from 'react';
import { DayNav } from '@/components/day-nav';
import { EntryRow } from '@/components/recurring/entry-row';
import { Button } from '@/components/ui-pasto';
import { addDays, formatDayLong, formatDayShort } from '@/lib/format';
import { dayEntries, MAX_DAYS_AHEAD } from '@/lib/recurring-calendar';
import type { MoveTarget } from '@/lib/recurring-move';
import type { RecurringBooking } from '@/lib/types/panel';

/** La Lista: los turnos fijos de un día, por hora, con el estado de esa fecha y sus acciones. */
export function RecurringDay({
  clubId,
  rules,
  date,
  today,
  timezone,
  onDate,
  onOpen,
  onNew,
  onMove,
  jumpToConflict = false,
  onJumped,
}: {
  clubId: string;
  rules: RecurringBooking[];
  date: string;
  today: string;
  timezone: string;
  onDate: (date: string) => void;
  onOpen: (ruleId: string) => void;
  onNew: () => void;
  onMove: (target: MoveTarget) => void;
  /** Se llegó desde el aviso de choques: se lleva a la vista la fila que choca (en el celular queda bajo el pliegue). */
  jumpToConflict?: boolean;
  onJumped?: () => void;
}) {
  const entries = dayEntries(rules, date, today, timezone);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!jumpToConflict) return;
    list.current?.querySelector('[data-status="conflict"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    onJumped?.();
  }, [jumpToConflict, date, onJumped]);
  const long = formatDayLong(date);
  const title = date === today ? `Hoy, ${long}` : long.charAt(0).toUpperCase() + long.slice(1);

  return (
    <section aria-labelledby="dia-turnos-fijos" className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="dia-turnos-fijos" className="text-lg font-bold" aria-live="polite">
          {title}
        </h2>
        <DayNav date={date} today={today} min={today} max={addDays(today, MAX_DAYS_AHEAD)} picker onChange={onDate} />
      </div>

      {entries.length === 0 ? (
        <div className="mt-4 flex flex-col items-start gap-3 rounded-[var(--radius)] border border-dashed p-4">
          <p className="text-muted-foreground">Este día no hay turnos fijos.</p>
          <Button size="md" onClick={onNew}>
            Nuevo turno fijo<span className="sr-only"> el {formatDayShort(date)}</span>
          </Button>
        </div>
      ) : (
        <ul ref={list} className="mt-2 flex flex-col divide-y border-t">
          {entries.map((e) => (
            <EntryRow
              key={`${e.rule.id}:${date}`}
              clubId={clubId}
              date={date}
              entry={e}
              today={today}
              timezone={timezone}
              onMove={onMove}
              onOpen={() => onOpen(e.rule.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
