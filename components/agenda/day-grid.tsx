'use client';

import { useEffect, useRef } from 'react';
import { ClosedRanges, DayCourtItems } from '@/components/agenda/day-grid-items';
import { GRID_HEADER_PX, TimeGrid } from '@/components/week/time-grid';
import { useRoomBelow } from '@/hooks/use-room-below';
import type { AgendaDayGrid } from '@/lib/agenda-day';
import type { WeekFree } from '@/lib/agenda-week';
import { SPORTS } from '@/lib/schemas/court';

/** Alto mínimo del turno más corto (44 px tocables). */
const MIN_PX = 44;
/** Con menos ancho se cortan casi todos los nombres: si hay muchas canchas, la grilla se corre de costado. */
const MIN_COLUMN_PX = 148;
/** Lo que el layout deja libre abajo (`md:pb-8`). */
const BOTTOM_PX = 32;
/** En una ventana muy baja, mejor scrollear la página que una rendija. */
const MIN_GRID_PX = 320;

/**
 * El Día en la compu: todas las canchas lado a lado, con los turnos a su hora y los huecos libres. Las horas se estiran
 * para que el día entre justo; si no entra, se scrollea adentro y abre con la hora actual a la vista.
 */
export function DayGrid({
  grid,
  date,
  timezone,
  onOpen,
  onFree,
}: {
  grid: AgendaDayGrid;
  date: string;
  timezone: string;
  onOpen: (bookingId: string) => void;
  onFree: (courtId: string, free: WeekFree) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const room = useRoomBelow(scroller, BOTTOM_PX);
  const { from, to, columns } = grid;
  const maxHeight = Math.max(MIN_GRID_PX, room ?? 0);
  // 2 px: los bordes de arriba y de abajo.
  const scale = Math.max(MIN_PX / grid.shortest, (maxHeight - GRID_HEADER_PX - 2) / (to - from));

  const pastUntil = columns[0]?.day.pastUntil ?? null;
  const now = pastUntil !== null && pastUntil >= from && pastUntil < to ? pastUntil : null;

  // Solo al abrir un día (y al medir): si siguiera al reloj, le movería la grilla mientras la mira.
  const opening = useRef({ now, from, scale });
  useEffect(() => {
    opening.current = { now, from, scale };
  });
  const measured = room !== null;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !measured) return;
    const o = opening.current;
    // Un tercio de la pantalla queda para lo que acaba de pasar.
    el.scrollTop = o.now === null ? 0 : (o.now - o.from) * o.scale - el.clientHeight / 3;
  }, [date, measured]);

  return (
    <TimeGrid
      from={from}
      to={to}
      scale={scale}
      maxHeight={maxHeight}
      minColumn={MIN_COLUMN_PX}
      now={now}
      scrollerRef={scroller}
      label="Canchas del día"
      columns={columns.map(({ court, day }) => ({
        key: court.id,
        header: (
          <span className="flex max-w-full min-w-0 items-baseline gap-1.5 px-2">
            <span className="truncate text-[15px]" title={court.name}>
              {court.name}
            </span>
            {court.sportCode && (
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {SPORTS[court.sportCode] ?? court.sportCode}
              </span>
            )}
          </span>
        ),
        open: day.open,
        pastUntil: day.pastUntil,
        children: (y) => (
          <>
            {day.open.length > 0 && <ClosedRanges open={day.open} from={from} to={to} y={y} />}
            <DayCourtItems
              day={day}
              courtName={court.name}
              y={y}
              timezone={timezone}
              onOpen={onOpen}
              onFree={(f) => onFree(court.id, f)}
            />
          </>
        ),
      }))}
    />
  );
}
