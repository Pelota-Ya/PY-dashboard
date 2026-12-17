'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

type Tip = { cell: StatsHeatCell; el: HTMLElement };

/**
 * Mapa de calor día × hora de la ocupación. En el celular va vertical (días en columnas) para que cada cuadrito se
 * pueda tocar; desde tablet, horizontal con el porcentaje adentro. El detalle sale en un globito al lado del
 * cuadrito: al pasar el mouse o llegar con el teclado, y fijo al tocarlo (otro toque o tocar afuera lo cierra).
 */
export function Heatmap({ cells }: { cells: StatsHeatCell[] }) {
  const { hours, rows } = heatGrid(cells);
  const [picked, setPicked] = useState<Tip | null>(null);
  const [hovered, setHovered] = useState<Tip | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const shown = hovered ?? picked;

  // Arriba del cuadrito y centrado; abajo si no entra en la pantalla, y sin salirse del mapa a los costados.
  useLayoutEffect(() => {
    if (!shown || !wrap.current || !tipRef.current) {
      setPos(null);
      return;
    }
    // Al cruzar el ancho de tablet se cambia de grilla y el cuadrito queda oculto: se cierra el globito.
    if (!shown.el.offsetParent) {
      setPicked(null);
      setHovered(null);
      return;
    }
    const w = wrap.current.getBoundingClientRect();
    const r = shown.el.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    const left = Math.max(0, Math.min(r.left - w.left + r.width / 2 - t.width / 2, w.width - t.width));
    const top = r.top - t.height - 8 < 8 ? r.bottom - w.top + 8 : r.top - w.top - t.height - 8;
    setPos({ left, top });
  }, [shown, layoutTick]);

  useEffect(() => {
    if (!shown) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return;
        setPicked(null);
        setHovered(null);
      } else if (!(e.target as Element).closest('[data-heat-cell]')) setPicked(null);
    };
    // Si cambia el ancho (o el alto, cuando el celular esconde la barra del navegador), se reubica en vez de cerrarse.
    const relayout = () => setLayoutTick((n) => n + 1);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('resize', relayout);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('resize', relayout);
    };
  }, [shown]);

  const cell = (c: StatsHeatCell | null, key: string, withValue: boolean) =>
    c ? (
      <button
        key={key}
        type="button"
        data-heat-cell
        aria-label={describe(c)}
        aria-pressed={picked?.cell === c}
        onClick={(e) => setPicked(picked?.cell === c ? null : { cell: c, el: e.currentTarget })}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered({ cell: c, el: e.currentTarget })}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(null)}
        // Solo el foco del teclado: un toque también enfoca, y el globito tiene que cerrarse con el segundo toque.
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHovered({ cell: c, el: e.currentTarget })}
        onBlur={() => setHovered(null)}
        style={{ background: heatColor(c.occupancy ?? 0) }}
        className={cn(
          // El ::after suma la separación entre cuadritos al área táctil: no quedan huecos donde el toque se pierda.
          'relative min-w-0 rounded-[4px] text-[11px] font-bold tabular-nums outline-none hover:ring-2 hover:ring-foreground focus-visible:ring-2 focus-visible:ring-foreground after:absolute after:-inset-[1.5px]',
          withValue ? 'h-8' : 'h-11',
          heatIsDark(c.occupancy ?? 0) ? 'text-heat-full-fg' : 'text-foreground',
          picked?.cell === c && 'ring-3 ring-accent ring-offset-1 ring-offset-foreground',
        )}
      >
        {withValue && Math.round((c.occupancy ?? 0) * 100)}
      </button>
    ) : (
      <span key={key} aria-hidden className={cn('h-11 rounded-[4px] md:h-8', CLOSED)} />
    );

  return (
    <div ref={wrap} className="relative">
      {/* Con teclado, el mapa son decenas de cuadritos: se puede saltar al detalle y a lo que sigue. */}
      <a
        href="#heatmap-end"
        className="sr-only rounded-lg bg-foreground text-sm font-semibold text-background focus:not-sr-only focus:mb-2 focus:inline-flex focus:min-h-11 focus:items-center focus:px-3"
      >
        Saltar el mapa
      </a>
      {/* Celular: días en columnas, horas en filas */}
      <div className="-mx-2 grid grid-cols-[max-content_repeat(7,minmax(0,1fr))] gap-[3px] md:hidden">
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

      {shown && (
        <div
          ref={tipRef}
          aria-hidden
          style={pos ?? { left: 0, top: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute z-20 w-max max-w-60 rounded-xl bg-foreground px-3 py-2 text-[13px] leading-snug text-background shadow-lg"
        >
          <b>
            {WEEKDAY_SHORT[shown.cell.dayOfWeek]} {hourLabel(shown.cell.hour)}
          </b>
          <br />
          {formatPercent(shown.cell.occupancy ?? 0)} lleno · {shown.cell.bookedSlots} de {shown.cell.openSlots}{' '}
          {plural(shown.cell.openSlots, 'turno', 'turnos')}
          <br />
          {formatPrice(shown.cell.income)}
          {shown.cell.noShows > 0 && ` · ${shown.cell.noShows} ${shown.cell.noShows === 1 ? 'faltazo' : 'faltazos'}`}
        </div>
      )}

      {/* El globito es visual: el lector de pantalla lee el detalle de acá. */}
      <p id="heatmap-end" tabIndex={-1} aria-live="polite" className="mt-3 text-sm text-muted-foreground outline-none">
        Tocá un cuadrito para ver el detalle.
        {picked && <span className="sr-only">{describe(picked.cell)}</span>}
      </p>
    </div>
  );
}
