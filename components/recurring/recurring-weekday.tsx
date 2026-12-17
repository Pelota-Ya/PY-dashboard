'use client';

import { AlertTriangle, ChevronRight, Phone } from 'lucide-react';
import { Button, press } from '@/components/ui-pasto';
import { plural } from '@/lib/agenda';
import { formatPhone } from '@/lib/format';
import { DAY_NAMES, dayPlural, timeRange, weeksShort } from '@/lib/recurring';
import { countByWeekday, weekdayRules } from '@/lib/recurring-list';
import { periodOf } from '@/lib/recurring-week';
import { WEEK } from '@/lib/schemas/court';
import type { RecurringBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** "los martes", "los sábados" */
const pluralDay = (dayOfWeek: number) => `los ${dayPlural(dayOfWeek)}`;

/**
 * La Lista: los turnos fijos de un día de la semana, de todas las canchas, por hora. Sin fechas (es la semana de siempre):
 * saltear o cambiar una fecha se hace desde el turno fijo.
 */
export function RecurringWeekday({
  rules,
  dayOfWeek,
  today,
  onDay,
  onOpen,
  onNew,
}: {
  rules: RecurringBooking[];
  dayOfWeek: number;
  today: string;
  onDay: (dayOfWeek: number) => void;
  onOpen: (ruleId: string) => void;
  onNew: () => void;
}) {
  const counts = countByWeekday(rules);
  const list = weekdayRules(rules, dayOfWeek);
  const title = pluralDay(dayOfWeek);

  return (
    <section aria-labelledby="dia-turnos-fijos" className="mt-5">
      <div className="-mx-2 grid grid-cols-7 gap-1 sm:mx-0" role="group" aria-label="Día de la semana">
        {WEEK.map(({ day, label }) => (
          <button
            key={day}
            type="button"
            aria-pressed={day === dayOfWeek}
            aria-label={`${DAY_NAMES[day]}: ${counts[day]} ${plural(counts[day], 'turno fijo', 'turnos fijos')}`}
            onClick={() => onDay(day)}
            className={cn(
              'flex h-14 flex-col items-center justify-center rounded-xl border-[1.5px] text-sm font-bold',
              press,
              day === dayOfWeek ? 'border-foreground bg-foreground text-background' : 'border-border bg-card',
            )}
          >
            {label}
            <span
              aria-hidden
              className={cn(
                'text-[11px] font-semibold tabular-nums',
                day === dayOfWeek ? 'text-background/80' : 'text-muted-foreground',
              )}
            >
              {counts[day] || '–'}
            </span>
          </button>
        ))}
      </div>

      <h2 id="dia-turnos-fijos" className="mt-5 text-lg font-bold" aria-live="polite">
        {title.charAt(0).toUpperCase() + title.slice(1)}
      </h2>

      {list.length === 0 ? (
        <div className="mt-2 flex flex-col items-start gap-3 rounded-[var(--radius)] border border-dashed p-4">
          <p className="text-muted-foreground">{`${title.charAt(0).toUpperCase() + title.slice(1)} no hay turnos fijos.`}</p>
          <Button size="md" onClick={onNew}>
            Nuevo turno fijo<span className="sr-only"> {title}</span>
          </Button>
        </div>
      ) : (
        <ul className="mt-2 flex flex-col divide-y border-t">
          {list.map((r) => (
            <RuleRow key={r.id} rule={r} today={today} onOpen={() => onOpen(r.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RuleRow({ rule: r, today, onOpen }: { rule: RecurringBooking; today: string; onOpen: () => void }) {
  const title = r.label ?? r.customer.name;
  const weeks = weeksShort(r.weeksOfMonth);
  const period = periodOf(r, today);
  const conflicts = r.upcoming.filter((u) => u.status === 'conflict').length;
  const details = [r.label && r.customer.name, weeks && `${weeks} del mes`, period].filter(Boolean).join(' · ');

  return (
    <li className="flex items-center gap-2 py-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${title}, ${timeRange(r)} en ${r.courtName}${details ? `, ${details}` : ''}${conflicts ? `, ${conflicts} ${plural(conflicts, 'fecha choca', 'fechas chocan')}` : ''}. Ver el turno fijo`}
        className={cn('-mx-2 flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-1 text-left', press)}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-muted-foreground tabular-nums">
            {timeRange(r)} · {r.courtName}
          </span>
          <span className="block text-lg leading-tight font-bold break-words">{title}</span>
          {details && <span className="block text-sm text-muted-foreground">{details}</span>}
          {conflicts > 0 && (
            <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
              <AlertTriangle className="size-4 shrink-0 text-warning-ink" aria-hidden />
              {conflicts} {plural(conflicts, 'fecha choca', 'fechas chocan')}: tocá para resolver
            </span>
          )}
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <a
        href={`tel:${r.customer.phone}`}
        className="grid size-11 shrink-0 place-items-center rounded-xl border"
        aria-label={`Llamar a ${r.customer.name} (${formatPhone(r.customer.phone)})`}
      >
        <Phone className="size-5" aria-hidden />
      </a>
    </li>
  );
}
