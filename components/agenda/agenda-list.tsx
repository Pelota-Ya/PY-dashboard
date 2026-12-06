import { EntryCard } from '@/components/agenda/entry-card';
import { FreeRow } from '@/components/agenda/free-row';
import type { AgendaEntry } from '@/lib/agenda';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { PanelBooking } from '@/lib/types/panel';

type BookingEntry = Extract<AgendaEntry, { type: 'booking' }>;

/** La agenda del día agrupada por hora: turnos (con su contador, si es hoy) y huecos libres. */
export function AgendaList({
  entries,
  date,
  timezone: tz,
  onOpen,
  renderTurn,
}: {
  entries: AgendaEntry[];
  date: string;
  timezone: string;
  onOpen: (e: AgendaEntry) => void;
  /** Lo que va debajo de cada turno (contador, "Deslizá: empezaron"); solo en la agenda de hoy. */
  renderTurn?: (b: PanelBooking, courtName: string) => React.ReactNode;
}) {
  const byHour = new Map<string, AgendaEntry[]>();
  for (const e of entries) {
    // Después de medianoche la hora lleva el día (la jornada de una franja nocturna termina al día siguiente).
    const nextDay = localDate(e.startsAt, tz) !== date;
    const h =
      formatTime(e.startsAt, tz).slice(0, 2) +
      ':00' +
      (nextDay ? ` (${formatDayShort(localDate(e.startsAt, tz)).split(' ')[0]})` : '');
    byHour.set(h, [...(byHour.get(h) ?? []), e]);
  }

  return (
    <div className="mt-4 grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3" aria-live="polite">
      {[...byHour.entries()].map(([hour, list]) => (
        <div key={hour} className="contents">
          <p className="pt-3 font-[family-name:var(--font-display)] text-[15px] font-bold text-muted-foreground tabular-nums">
            {hour}
          </p>
          <div className="flex min-w-0 flex-col gap-2 py-1.5">
            {list.some((e) => e.type === 'booking') && (
              <div className="flex flex-col gap-2 md:grid md:grid-cols-2">
                {list.map((e) =>
                  e.type === 'booking' ? (
                    <EntryCard key={e.booking.id} entry={e} timezone={tz} onOpen={() => onOpen(e)}>
                      {renderTurn?.(e.booking, (e as BookingEntry).courtName)}
                    </EntryCard>
                  ) : null,
                )}
              </div>
            )}
            {list.some((e) => e.type === 'free') && (
              <FreeRow
                frees={list.filter((e): e is Extract<AgendaEntry, { type: 'free' }> => e.type === 'free')}
                timezone={tz}
                onPick={onOpen}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
