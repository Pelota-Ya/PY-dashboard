'use client';

import { AlertTriangle, Ban, CalendarX, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { DaySheet } from '@/components/recurring/day-sheet';
import { Button } from '@/components/ui-pasto';
import { plural } from '@/lib/agenda';
import { formatDayLong } from '@/lib/format';
import { addMonths, type CalendarDay, clubMonth, isLastMonth, monthLabel, monthOf } from '@/lib/recurring-calendar';
import type { MoveTarget } from '@/lib/recurring-move';
import { WEEK } from '@/lib/schemas/court';
import type { RecurringBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Cómo lo lee el lector de pantalla: cuántos turnos fijos tiene el día y si alguno choca, está salteado o lo tapa un bloqueo. */
function describeDay(d: CalendarDay) {
  const n = d.entries.length;
  const conflicts = d.entries.filter((e) => e.status === 'conflict').length;
  const skipped = d.entries.filter((e) => e.status === 'skipped').length;
  const blocked = d.entries.filter((e) => e.status === 'blocked').length;
  return [
    `${formatDayLong(d.date)}: ${n} ${plural(n, 'turno fijo', 'turnos fijos')}`,
    conflicts > 0 && `${conflicts} con choque`,
    skipped > 0 && `${skipped} ${plural(skipped, 'salteado', 'salteados')}`,
    blocked > 0 && `${blocked} con la cancha bloqueada`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Mes del club con los turnos fijos de cada día. Tocar un día abre sus turnos fijos para saltear o reagendar. */
export function ClubCalendar({
  clubId,
  rules,
  month,
  today,
  timezone,
  onMonth,
  onMove,
}: {
  clubId: string;
  rules: RecurringBooking[];
  month: string;
  today: string;
  timezone: string;
  onMonth: (month: string) => void;
  onMove: (target: MoveTarget) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const weeks = clubMonth(rules, month, today, timezone);
  const openDay = open ? weeks.flat().find((d) => d?.date === open) : null;

  return (
    <section aria-label="Calendario de turnos fijos" className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <Button
          size="md"
          variant="ghost"
          aria-label="Mes anterior"
          disabled={month <= monthOf(today)}
          onClick={() => onMonth(addMonths(month, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Button>
        <h2 className="text-lg font-bold" aria-live="polite">
          {monthLabel(month).charAt(0).toUpperCase() + monthLabel(month).slice(1)}
        </h2>
        <Button
          size="md"
          variant="ghost"
          aria-label="Mes siguiente"
          disabled={isLastMonth(month, today)}
          onClick={() => onMonth(addMonths(month, 1))}
        >
          <ChevronRight className="size-5" aria-hidden />
        </Button>
      </div>
      <p className="mt-1 text-[13px] text-muted-foreground">Tocá un día para ver sus turnos fijos y saltear fechas.</p>

      <table className="-mx-3 mt-2 w-[calc(100%+1.5rem)] table-fixed border-separate border-spacing-0.5 text-center tabular-nums md:mx-0 md:w-full md:border-spacing-1">
        <thead>
          <tr>
            {WEEK.map((d) => (
              <th key={d.day} scope="col" className="text-[12px] font-semibold text-muted-foreground">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, i) => (
            <tr key={i}>
              {week.map((d, j) => (
                <td key={j} className="p-0 align-top">
                  {d && <DayCell d={d} isToday={d.date === today} onOpen={() => setOpen(d.date)} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {openDay && (
        <DaySheet
          clubId={clubId}
          day={openDay}
          today={today}
          timezone={timezone}
          // De a una hoja por vez: la del día se cierra y se abre la de cambiar la fecha.
          onMove={(target) => {
            setOpen(null);
            onMove(target);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function DayCell({ d, isToday, onOpen }: { d: CalendarDay; isToday: boolean; onOpen: () => void }) {
  const live = d.entries.filter((e) => ['booked', 'future', 'conflict'].includes(e.status)).length;
  const conflict = d.entries.some((e) => e.status === 'conflict');
  const skipped = d.entries.some((e) => e.status === 'skipped');
  const blocked = d.entries.some((e) => e.status === 'blocked');
  const base = 'flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-lg border text-sm md:h-20';
  // Hoy va al final: si no, el borde de los otros estados lo pisa.
  const today = isToday && 'border-2 border-foreground';
  if (d.entries.length === 0) {
    return <span className={cn(base, 'border-transparent text-muted-foreground', today)}>{d.day}</span>;
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={describeDay(d)}
      className={cn(
        base,
        d.isPast ? 'bg-muted text-muted-foreground' : 'bg-card font-bold hover:bg-secondary',
        conflict && !d.isPast && 'border-warning bg-warning-soft',
        today,
      )}
    >
      <span>{d.day}</span>
      <span className="flex items-center text-[11px] font-semibold md:gap-0.5" aria-hidden>
        {conflict && !d.isPast ? (
          <AlertTriangle className="size-3.5" />
        ) : (
          live > 0 && <span className="rounded-full bg-primary px-1 text-primary-foreground md:px-1.5">{live}</span>
        )}
        {skipped && !d.isPast && <CalendarX className="size-3 text-muted-foreground md:size-3.5" />}
        {blocked && !d.isPast && <Ban className="size-3 text-muted-foreground md:size-3.5" />}
      </span>
    </button>
  );
}
