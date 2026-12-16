'use client';

import { DAY_NAMES, EVERY_WEEK, isEveryWeek, repeatSummary } from '@/lib/recurring';
import { cn } from '@/lib/utils';

/**
 * "¿Qué lunes del mes?": chips del 1º al 5º (todas marcadas = todas las semanas) y, abajo, cómo queda dicho en
 * criollo ("1º y 2º lunes de cada mes"), como el "Se repite" de Google Calendar.
 */
export function WeeksOfMonthField({
  dayOfWeek,
  value,
  onChange,
  error,
}: {
  dayOfWeek: number;
  value: number[];
  onChange: (weeks: number[]) => void;
  error?: string;
}) {
  const day = DAY_NAMES[dayOfWeek].toLowerCase();
  const toggle = (w: number) =>
    onChange(value.includes(w) ? value.filter((x) => x !== w) : [...value, w].sort((a, b) => a - b));
  // El 5º existe solo algunos meses: si no van todas las semanas, se avisa.
  const onlySomeWithFifth = value.includes(5) && !isEveryWeek(value);

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">¿Qué {day} del mes?</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {EVERY_WEEK.map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={value.includes(w)}
            aria-label={`${w}º ${day} del mes`}
            onClick={() => toggle(w)}
            className={cn(
              'h-11 rounded-xl border-[1.5px] text-sm font-semibold tabular-nums',
              value.includes(w) ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground',
            )}
          >
            {w}º
          </button>
        ))}
      </div>
      {error ? (
        <span id="rec-weeksOfMonth-error" className="text-[13px] text-destructive">
          {error}
        </span>
      ) : (
        <p className="text-sm" aria-live="polite">
          <b>{repeatSummary(dayOfWeek, value)}</b>
          {onlySomeWithFifth && (
            <span className="block text-[13px] text-muted-foreground">El 5º {day} existe solo algunos meses.</span>
          )}
        </p>
      )}
      {!isEveryWeek(value) && (
        <button
          type="button"
          onClick={() => onChange([...EVERY_WEEK])}
          className="inline-flex min-h-11 items-center self-start text-[13px] font-semibold text-primary underline"
        >
          Volver a todas las semanas
        </button>
      )}
    </fieldset>
  );
}
