'use client';

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

const box = 'grid size-11 place-items-center rounded-xl border bg-card disabled:opacity-40';

const LABELS = {
  semana: { prev: 'Semana anterior', next: 'Semana siguiente', current: 'Ir a esta semana' },
  mes: { prev: 'Mes anterior', next: 'Mes siguiente', current: 'Ir a este mes' },
} as const;

/**
 * Flechas de la Semana y el Mes, y "Hoy" si se está en otra semana u otro mes (como `DayNav` en el Día). `null` en
 * `prev`/`next`: la API ya no deja ir más lejos.
 */
export function RangeNav({
  range,
  prev,
  next,
  isCurrent,
  onChange,
  onToday,
}: {
  range: keyof typeof LABELS;
  prev: string | null;
  next: string | null;
  isCurrent: boolean;
  onChange: (date: string) => void;
  onToday: () => void;
}) {
  const l = LABELS[range];
  return (
    <div className="flex shrink-0 gap-1.5 sm:gap-2">
      <button type="button" aria-label={l.prev} disabled={!prev} onClick={() => prev && onChange(prev)} className={box}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      {!isCurrent && (
        <button
          type="button"
          onClick={onToday}
          aria-label={l.current}
          className="grid h-11 min-w-11 place-items-center rounded-xl border bg-card text-sm font-semibold sm:px-3"
        >
          <span className="flex items-center gap-1">
            <CalendarDays className="size-4" aria-hidden /> <span className="max-sm:hidden">Hoy</span>
          </span>
        </button>
      )}
      <button type="button" aria-label={l.next} disabled={!next} onClick={() => next && onChange(next)} className={box}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
