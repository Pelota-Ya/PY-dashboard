'use client';

import { useState } from 'react';
import { plural } from '@/lib/agenda';
import { formatPrice } from '@/lib/format';
import {
  formatPercent,
  HEAT_RAMP,
  heatColor,
  heatGrid,
  heatIsDark,
  hourLabel,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
} from '@/lib/stats';
import type { StatsHeatCell } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Rayado de "cerrado": la cancha no ofrece turnos a esa hora. */
const CLOSED = 'bg-[repeating-linear-gradient(45deg,var(--background)_0_3px,var(--border)_3px_5px)]';

const describe = (c: StatsHeatCell) =>
  `${WEEKDAY_LONG[c.dayOfWeek]} ${hourLabel(c.hour)}: ${formatPercent(c.occupancy ?? 0)} lleno, ${c.bookedSlots} de ${c.openSlots} ${plural(c.openSlots, 'turno', 'turnos')}, ${formatPrice(c.income)}`;

/**
 * Mapa de calor día × hora de la ocupación. En el celular va vertical (días en columnas) para que cada cuadrito se
 * pueda tocar; desde tablet, horizontal con el porcentaje adentro. Tocar un cuadrito muestra su detalle abajo.
 */
export function Heatmap({ cells }: { cells: StatsHeatCell[] }) {
  const { hours, rows } = heatGrid(cells);
  const [picked, setPicked] = useState<StatsHeatCell | null>(null);

  const cell = (c: StatsHeatCell | null, key: string, withValue: boolean) =>
    c ? (
      <button
        key={key}
        type="button"
        aria-label={describe(c)}
        aria-pressed={picked === c}
        onClick={() => setPicked(picked === c ? null : c)}
        style={{ background: heatColor(c.occupancy ?? 0) }}
        className={cn(
          'min-w-0 rounded-[4px] text-[11px] font-bold tabular-nums outline-none hover:ring-2 hover:ring-foreground focus-visible:ring-2 focus-visible:ring-foreground',
          withValue ? 'h-8' : 'h-7',
          heatIsDark(c.occupancy ?? 0) ? 'text-white' : 'text-foreground',
          picked === c && 'ring-3 ring-accent ring-offset-1 ring-offset-foreground',
        )}
      >
        {withValue && Math.round((c.occupancy ?? 0) * 100)}
      </button>
    ) : (
      <span key={key} aria-hidden className={cn('h-7 rounded-[4px]', CLOSED)} />
    );

  return (
    <div>
      {/* Con teclado, el mapa son decenas de cuadritos: se puede saltar al detalle y a lo que sigue. */}
      <a
        href="#heatmap-end"
        className="sr-only rounded-lg bg-foreground px-3 py-2 text-sm font-semibold text-background focus:not-sr-only focus:mb-2 focus:inline-block focus:px-3 focus:py-2"
      >
        Saltar el mapa
      </a>
      {/* Celular: días en columnas, horas en filas */}
      <div className="grid gap-[3px] md:hidden" style={{ gridTemplateColumns: `3.2em repeat(7, 1fr)` }}>
        <span />
        {rows.map((r) => (
          <span key={r.dayOfWeek} className="text-center text-xs font-semibold text-muted-foreground">
            {WEEKDAY_SHORT[r.dayOfWeek]}
          </span>
        ))}
        {hours.map((h, hi) => [
          <span key={`h${h}`} className="self-center text-xs font-semibold text-muted-foreground tabular-nums">
            {hourLabel(h)}
          </span>,
          ...rows.map((r) => cell(r.cells[hi], `${r.dayOfWeek}-${h}`, false)),
        ])}
      </div>
      {/* Tablet y compu: días en filas, horas en columnas, con el % adentro */}
      <div className="hidden gap-[3px] md:grid" style={{ gridTemplateColumns: `2.8em repeat(${hours.length}, 1fr)` }}>
        <span />
        {hours.map((h) => (
          <span key={h} className="text-center text-[11px] text-muted-foreground tabular-nums">
            {h % 24}
          </span>
        ))}
        {rows.map((r) => [
          <span key={`d${r.dayOfWeek}`} className="self-center text-xs font-semibold text-muted-foreground">
            {WEEKDAY_SHORT[r.dayOfWeek]}
          </span>,
          ...r.cells.map((c, hi) => cell(c, `${r.dayOfWeek}-${hours[hi]}`, true)),
        ])}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Vacío</span>
        <span
          aria-hidden
          className="h-2.5 w-28 rounded-full"
          style={{ background: `linear-gradient(90deg, ${HEAT_RAMP.join(',')})` }}
        />
        <span>Lleno</span>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <span aria-hidden className={cn('size-3 rounded-[3px]', CLOSED)} />
          Cerrado
        </span>
      </div>

      <p id="heatmap-end" tabIndex={-1} aria-live="polite" className="mt-3 min-h-6 rounded-xl text-sm outline-none">
        {picked ? (
          <span className="block rounded-xl bg-secondary px-3 py-2">
            <b>
              {WEEKDAY_SHORT[picked.dayOfWeek]} {hourLabel(picked.hour)}
            </b>{' '}
            · {formatPercent(picked.occupancy ?? 0)} lleno · {picked.bookedSlots} de {picked.openSlots}{' '}
            {plural(picked.openSlots, 'turno', 'turnos')} · {formatPrice(picked.income)}
            {picked.noShows > 0 && ` · ${picked.noShows} ${picked.noShows === 1 ? 'faltazo' : 'faltazos'}`}
          </span>
        ) : (
          <span className="text-muted-foreground">Tocá un cuadrito para ver el detalle.</span>
        )}
      </p>
    </div>
  );
}
