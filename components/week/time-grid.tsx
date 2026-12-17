'use client';

import type { Ref } from 'react';
import { gridHours } from '@/lib/recurring-week';
import { toTime } from '@/lib/schemas/court';
import { gridY, type MinuteRange, visibleHours } from '@/lib/time-grid';
import { cn } from '@/lib/utils';

/** Pasa minutos desde las 00:00 a píxeles desde arriba de la grilla. */
export type GridY = (minute: number) => number;

/** Alto del encabezado de las columnas (`h-9`). */
export const GRID_HEADER_PX = 36;

export interface TimeGridColumn {
  key: string;
  header: React.ReactNode;
  /** Lo que abre ese día, en minutos (el resto va en gris = cerrado). */
  open: { from: number; to: number }[];
  /** Encabezado de un día que ya pasó, por ejemplo. */
  headerClassName?: string;
  /** Hasta qué minuto ya pasó (Infinity = todo el día): se tiñe para distinguirlo de lo abierto sin turnos. */
  pastUntil?: number | null;
  /** Turnos y huecos, en posición absoluta con `y`. */
  children: (y: GridY) => React.ReactNode;
}

/**
 * Grilla por hora: columna de horas fija a la izquierda y una columna por día, con lo cerrado en gris. En el celular
 * entran 3 días y se desliza de a uno; en la compu, todos. La usan la Semana de Turnos fijos, la de la Agenda y el Día
 * de la Agenda en la compu (ahí cada columna es una cancha).
 */
export function TimeGrid({
  from,
  to,
  scale,
  columns,
  scrollerRef,
  label,
  maxHeight,
  minColumn,
  now,
  gaps = [],
}: {
  from: number;
  to: number;
  /** Píxeles por minuto. */
  scale: number;
  columns: TimeGridColumn[];
  scrollerRef?: Ref<HTMLDivElement>;
  /** Con nombre, la grilla se puede enfocar y deslizar con el teclado aunque no tenga botones (una semana pasada). */
  label?: string;
  /** Con tope de alto, la grilla scrollea adentro y el encabezado queda fijo. */
  maxHeight?: number;
  /** Ancho mínimo de cada columna, en píxeles: si no entran todas, se corre de costado. */
  minColumn?: number;
  /** El minuto actual: una línea roja detrás de los turnos (por delante, parecían tachados). */
  now?: number | null;
  /** Horas en que no abre ningún día: se achican a un divisor "Cerrado" en vez de ocupar filas grises. */
  gaps?: MinuteRange[];
}) {
  const y: GridY = gridY(from, scale, gaps);
  const height = y(to);
  const hours = visibleHours(gridHours({ from, to }), gaps);
  // Con tope de alto las columnas se estiraban solo hasta el tope, y el encabezado fijo se iba al scrollear más abajo.
  const minHeight = height + GRID_HEADER_PX;

  return (
    <div
      ref={scrollerRef}
      role={label ? 'region' : undefined}
      aria-label={label}
      tabIndex={label ? 0 : undefined}
      className="relative mt-2 flex snap-x snap-mandatory scroll-pt-9 scroll-pl-12 overflow-x-auto rounded-[var(--radius)] border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ maxHeight }}
    >
      <div className="sticky left-0 z-10 w-12 shrink-0 border-r bg-card" style={{ minHeight }}>
        <div className="sticky top-0 z-[2] h-9 border-b bg-card" />
        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span
              key={m}
              className={cn(
                'absolute right-1.5 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums first:translate-y-0',
                // La pastilla de la hora actual la taparía a medias.
                now != null && Math.abs(y(m) - y(now)) < 16 && 'invisible',
              )}
              style={{ top: y(m) }}
            >
              {toTime(m)}
            </span>
          ))}
          {gaps.map((g) => (
            <span key={g.from} className="sr-only">
              Cerrado de {toTime(g.from)} a {toTime(g.to)}
            </span>
          ))}
          {now != null && (
            <span
              className="absolute right-0.5 -translate-y-1/2 rounded bg-destructive px-1 text-[11px] font-bold text-destructive-foreground tabular-nums"
              style={{ top: y(now) }}
            >
              <span className="sr-only">Ahora: </span>
              {toTime(now)}
            </span>
          )}
        </div>
      </div>
      {columns.map((col) => (
        <div
          key={col.key}
          data-column={col.key}
          className="min-w-0 shrink-0 basis-[30%] snap-start border-r last:border-r-0 md:basis-0 md:flex-1"
          style={{ minWidth: minColumn, minHeight }}
        >
          <h3
            className={cn(
              'sticky top-0 z-[2] grid h-9 place-items-center border-b bg-card text-sm font-bold',
              col.headerClassName,
            )}
          >
            {col.header}
          </h3>
          {/* Fondo gris = cerrado; los rangos abiertos van en blanco encima. */}
          <div className="relative bg-muted" style={{ height }}>
            {col.open.map((o) => (
              <div
                key={o.from}
                className="absolute inset-x-0 bg-card"
                style={{ top: y(o.from), height: y(o.to) - y(o.from) }}
              />
            ))}
            {col.pastUntil != null && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 bg-muted/70"
                style={{ height: Math.min(height, Math.max(0, y(col.pastUntil))) }}
              />
            )}
            {hours.map((m) => (
              <div key={m} className="absolute inset-x-0 border-t border-border/70" style={{ top: y(m) }} />
            ))}
            {gaps.map((g) => (
              <div
                key={`gap${g.from}`}
                aria-hidden
                className="absolute inset-x-0 grid place-items-center border-y border-dashed border-border bg-muted text-[11px] text-muted-foreground"
                style={{ top: y(g.from), height: y(g.to) - y(g.from) }}
              >
                {/* El rango va en la columna de horas: en cada columna no entra. */}
                Cerrado
              </div>
            ))}
            {col.open.length === 0 && (
              <span className="absolute inset-x-0 top-2 text-center text-[11px] text-muted-foreground">Cerrado</span>
            )}
            {now != null && (
              <div aria-hidden className="absolute inset-x-0 h-0.5 bg-destructive" style={{ top: y(now) - 1 }} />
            )}
            {col.children(y)}
          </div>
        </div>
      ))}
    </div>
  );
}
