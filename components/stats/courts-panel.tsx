'use client';

import { useState } from 'react';
import { Delta } from '@/components/stats/delta';
import { Chip } from '@/components/ui-pasto';
import { formatPrice } from '@/lib/format';
import { SPORTS } from '@/lib/schemas/court';
import { delta, formatPercent } from '@/lib/stats';
import type { PeriodStats } from '@/lib/types/panel';

/** Una barra por cancha, por ocupación o por plata, con la variación contra el período anterior. */
export function CourtsPanel({ current, previous }: { current: PeriodStats; previous: PeriodStats | null }) {
  const [by, setBy] = useState<'occupancy' | 'income'>('occupancy');
  const max = by === 'occupancy' ? 1 : Math.max(1, ...current.courts.map((c) => c.income));
  if (!current.courts.length) return <p className="text-muted-foreground">No hay canchas activas de este deporte.</p>;
  return (
    <>
      <div role="group" aria-label="Medir por" className="mb-4 flex gap-2">
        <Chip active={by === 'occupancy'} onClick={() => setBy('occupancy')}>
          Ocupación
        </Chip>
        <Chip active={by === 'income'} onClick={() => setBy('income')}>
          Ingresos
        </Chip>
      </div>
      <ul className="flex flex-col gap-4">
        {current.courts.map((c) => {
          const p = previous?.courts.find((x) => x.id === c.id);
          const value = c[by];
          return (
            <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
              <span className="font-semibold">
                {c.name}{' '}
                <span className="text-sm font-medium text-muted-foreground">{SPORTS[c.sportCode] ?? c.sportCode}</span>
              </span>
              <span className="flex items-center gap-2 font-bold tabular-nums">
                {by === 'occupancy' ? formatPercent(value) : formatPrice(value)}
                {p && <Delta d={delta(value, p[by], by === 'occupancy' ? 'pts' : 'pct')} />}
              </span>
              <span className="col-span-2 h-2.5 rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-primary" style={{ width: `${(value / max) * 100}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
