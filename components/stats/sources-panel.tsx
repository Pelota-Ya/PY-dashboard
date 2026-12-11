'use client';

import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { plural } from '@/lib/agenda';
import { formatPercent, MINUTES_PER_WHATSAPP, timeSaved, weekLabel } from '@/lib/stats';
import type { PeriodStats, StatsBySource } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Mismos colores que la agenda; siempre con su nombre al lado (nunca solo color). */
const SOURCES: { key: keyof StatsBySource; label: string; color: string }[] = [
  { key: 'web', label: 'Online', color: 'bg-source-web' },
  { key: 'manual', label: 'A mano', color: 'bg-source-manual' },
  { key: 'recurring', label: 'Fijos', color: 'bg-source-recurring' },
];

/** Online contra a mano: la barra del período, las horas de WhatsApp que se ahorró y semana por semana. */
export function SourcesPanel({ current }: { current: PeriodStats }) {
  const total = current.bookings || 1;
  const [week, setWeek] = useState<number | null>(null);
  const max = Math.max(1, ...current.weeks.map((w) => w.web + w.manual + w.recurring));
  const picked = week === null ? null : current.weeks[week];

  return (
    <>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {SOURCES.map(
          (s) =>
            current.bySource[s.key] > 0 && (
              <span key={s.key} className={s.color} style={{ flex: current.bySource[s.key] }} />
            ),
        )}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {SOURCES.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2.5 rounded-[3px]', s.color)} />
            {s.label} <b>{formatPercent(current.bySource[s.key] / total)}</b>
            <span className="text-muted-foreground">({current.bySource[s.key]})</span>
          </li>
        ))}
      </ul>

      {current.bySource.web > 0 && (
        <div className="my-4 flex items-center gap-3 rounded-2xl bg-secondary p-3.5">
          <MessageCircle className="size-7 shrink-0 text-primary" aria-hidden />
          <p className="text-sm text-muted-foreground">
            <b className="block font-[family-name:var(--font-display)] text-2xl leading-tight text-foreground">
              ≈ {timeSaved(current.bySource.web)} de WhatsApp
            </b>
            que te ahorraste: {current.bySource.web}{' '}
            {plural(current.bySource.web, 'reserva entró sola', 'reservas entraron solas')} por tu link (calculamos{' '}
            {MINUTES_PER_WHATSAPP} min cada una).
          </p>
        </div>
      )}

      <h3 className="mt-4 mb-2 text-lg font-bold">Semana por semana</h3>
      <div className="flex h-48 items-stretch gap-2">
        {current.weeks.map((w, i) => {
          const t = w.web + w.manual + w.recurring;
          const partial = /\(\d+ días?\)/.test(weekLabel(w));
          return (
            <button
              key={w.from}
              type="button"
              aria-pressed={week === i}
              aria-label={`Semana ${weekLabel(w)}: ${w.web} online, ${w.manual} a mano, ${w.recurring} ${plural(w.recurring, 'fijo', 'fijos')}`}
              onClick={() => setWeek(week === i ? null : i)}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                week === i && 'bg-muted',
              )}
            >
              <span className="text-[13px] font-bold tabular-nums">{t}</span>
              {/* Semana incompleta, más clara: no es una caída. */}
              <span
                className={cn('flex w-[min(44px,70%)] flex-col-reverse gap-0.5', partial && 'opacity-45')}
                style={{ height: `${(t / max) * 75}%` }}
              >
                {SOURCES.map(
                  (s) =>
                    w[s.key] > 0 && (
                      <span key={s.key} className={cn(s.color, 'last:rounded-t')} style={{ flex: w[s.key] }} />
                    ),
                )}
              </span>
              <span className="max-w-full truncate text-[11px] text-muted-foreground">
                {weekLabel(w).replace(/ \(.*/, '')}
              </span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {picked
          ? `Semana ${weekLabel(picked)}: ${picked.web} online, ${picked.manual} a mano, ${picked.recurring} ${plural(picked.recurring, 'fijo', 'fijos')}`
          : 'Tocá una semana para ver el detalle.'}
      </p>
    </>
  );
}
