'use client';

import { useRef, useState } from 'react';
import { CourtTile } from '@/components/turn-timer/court-tile';
import { Chip } from '@/components/ui-pasto';
import { formatTime } from '@/lib/format';
import { courtsNow } from '@/lib/turn-timer';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

type Filter = 'all' | 'playing' | 'waiting';

/** Las tarjetas de Cronómetros: una tarjeta por cancha, la más urgente primero, y un aviso arriba cuando una se pasó de hora. */
export function CourtsNowView({
  agenda,
  now,
  onOpen,
  onStart,
  onEnd,
  disabled,
}: {
  agenda: Agenda;
  now: Date;
  onOpen: (b: PanelBooking) => void;
  onStart: (b: PanelBooking) => void;
  onEnd: (b: PanelBooking) => void;
  disabled: boolean;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const gridRef = useRef<HTMLDivElement>(null);
  // Al terminar, la tarjeta se reordena (pasa a libre, al final) y su botón desaparece: el foco va al principio de la
  // grilla, para que Tab siga por las canchas y no salte afuera.
  const end = (b: PanelBooking) => {
    onEnd(b);
    gridRef.current?.focus({ preventScroll: true });
    // Solo si el principio de la grilla quedó arriba de la pantalla: con el dedo no tiene que saltar la página.
    if (gridRef.current && gridRef.current.getBoundingClientRect().top < 0) {
      gridRef.current.scrollIntoView({ block: 'start' });
    }
  };
  const tz = agenda.timezone;
  const rows = courtsNow(agenda, now);
  const playing = rows.filter((r) => r.current && r.current.state.kind !== 'waiting');
  const waiting = rows.filter((r) => r.current?.state.kind === 'waiting');
  const shown = filter === 'playing' ? playing : filter === 'waiting' ? waiting : rows;
  // El que terminó hace más (las filas vienen ordenadas por urgencia), igual que la barra en vivo.
  const finished = rows.find((r) => r.current?.state.kind === 'over');

  return (
    <div className="mt-4">
      {finished?.current && finished.current.state.kind === 'over' && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl bg-destructive px-3.5 py-2.5 text-destructive-foreground">
          <span aria-hidden className="font-[family-name:var(--font-display)] text-[26px] font-extrabold tabular-nums">
            +{finished.current.state.over}&apos;
          </span>
          {/* Solo el texto que no cambia cada minuto es región viva: se anuncia una vez cuando una cancha termina. */}
          <span role="status" className="min-w-0 flex-1 text-sm leading-snug">
            <b className="block text-[15px]">{finished.court.name} se pasó de hora</b>
            {finished.current.booking.customer?.name ?? 'El turno'}
            {finished.next
              ? ` · a las ${formatTime(finished.next.startsAt, tz)} entra ${finished.next.customer?.name ?? 'el siguiente'}`
              : ' · no hay más turnos hoy'}
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => end(finished.current!.booking)}
            className="h-11 shrink-0 rounded-full border-[1.5px] border-current/60 px-3.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current disabled:opacity-60"
          >
            Terminó
          </button>
        </div>
      )}
      <div className="flex gap-1 overflow-x-auto pb-1">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          Todas <b className="tabular-nums">{rows.length}</b>
        </Chip>
        <Chip active={filter === 'playing'} onClick={() => setFilter('playing')}>
          En juego <b className="tabular-nums">{playing.length}</b>
        </Chip>
        <Chip active={filter === 'waiting'} onClick={() => setFilter('waiting')}>
          Por empezar <b className="tabular-nums">{waiting.length}</b>
        </Chip>
      </div>
      {shown.length === 0 ? (
        <p className="mt-6 text-muted-foreground">
          {rows.length === 0
            ? 'No hay canchas abiertas este día. Revisá los horarios en Club.'
            : filter === 'playing'
              ? 'No hay turnos en juego ahora.'
              : 'No hay turnos por empezar ahora.'}
        </p>
      ) : (
        <div
          ref={gridRef}
          tabIndex={-1}
          aria-label="Canchas"
          className="mt-3 grid grid-cols-2 gap-2.5 scroll-mt-3 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
        >
          {shown.map((r) => (
            <CourtTile
              key={r.court.id}
              row={r}
              timezone={tz}
              onOpen={onOpen}
              onStart={onStart}
              onEnd={end}
              disabled={disabled}
            />
          ))}
        </div>
      )}
    </div>
  );
}
