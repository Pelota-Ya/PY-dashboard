'use client';

import type { Ref } from 'react';
import { gridHours } from '@/lib/recurring-week';
import { toTime } from '@/lib/schemas/court';
import { cn } from '@/lib/utils';

/** Pasa minutos desde las 00:00 a píxeles desde arriba de la grilla. */
export type GridY = (minute: number) => number;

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
 * Grilla de una semana: columna de horas fija a la izquierda y una columna por día, con lo cerrado en gris. En el
 * celular entran 3 días y se desliza de a uno; en la compu, todos. La usan la Semana de Turnos fijos y la de la Agenda.
 */
export function TimeGrid({
  from,
  to,
  scale,
  columns,
  scrollerRef,
  label,
}: {
  from: number;
  to: number;
  /** Píxeles por minuto. */
  scale: number;
  columns: TimeGridColumn[];
  scrollerRef?: Ref<HTMLDivElement>;
  /** Con nombre, la grilla se puede enfocar y deslizar con el teclado aunque no tenga botones (una semana pasada). */
  label?: string;
}) {
  const height = (to - from) * scale;
  const y: GridY = (minute) => (minute - from) * scale;
  const hours = gridHours({ from, to });

  return (
    <div
      ref={scrollerRef}
      role={label ? 'region' : undefined}
      aria-label={label}
      tabIndex={label ? 0 : undefined}
      className="relative mt-2 flex snap-x snap-mandatory scroll-pl-12 overflow-x-auto rounded-[var(--radius)] border bg-card"
    >
      <div className="sticky left-0 z-10 w-12 shrink-0 border-r bg-card">
        <div className="h-9 border-b" />
        <div className="relative" style={{ height }}>
          {hours.map((m) => (
            <span
              key={m}
              className="absolute right-1.5 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums first:translate-y-0"
              style={{ top: y(m) }}
            >
              {toTime(m)}
            </span>
          ))}
        </div>
      </div>
      {columns.map((col) => (
        <div
          key={col.key}
          data-column={col.key}
          className="min-w-0 shrink-0 basis-[30%] snap-start border-r last:border-r-0 md:basis-0 md:flex-1"
        >
          <h3 className={cn('grid h-9 place-items-center border-b text-sm font-bold', col.headerClassName)}>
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
            {col.open.length === 0 && (
              <span className="absolute inset-x-0 top-2 text-center text-[11px] text-muted-foreground">Cerrado</span>
            )}
            {col.children(y)}
          </div>
        </div>
      ))}
    </div>
  );
}
