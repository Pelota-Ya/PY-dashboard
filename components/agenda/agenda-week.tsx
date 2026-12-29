'use client';

import { useKeptBooking } from '@/hooks/use-kept-booking';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { BookingDetail } from '@/components/agenda/booking-detail';
import { NewBookingSheet, type NewBookingPrefill } from '@/components/agenda/new-booking-sheet';
import { LoadError } from '@/components/agenda/load-error';
import { WeekDayItems } from '@/components/agenda/week-items';
import { TimeGrid } from '@/components/week/time-grid';
import { Chip, Skeleton } from '@/components/ui-pasto';
import { useNow } from '@/hooks/use-now';
import { mondayOf } from '@/lib/agenda-url';
import { agendaWeekGrid, freePrefill, weekCourts } from '@/lib/agenda-week';
import { dayParts } from '@/lib/format';
import { WEEK } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import { nextOnCourt } from '@/lib/turn-timer';
import { cn } from '@/lib/utils';

/** Alto mínimo de un turno (44 px tocables): las canchas de turnos cortos se estiran, como en Turnos fijos. */
const MIN_SLOT_PX = 48;
/** Ancho de la columna de horas (`w-12`): al deslizar hasta hoy, que no quede tapado por ella. */
const HOURS_PX = 48;

/**
 * Semana de una cancha en la Agenda: los turnos y bloqueos de cada día a su hora y los huecos libres. Tocar un turno abre
 * su detalle y tocar un hueco, "Nuevo" con cancha, día y hora precargados.
 */
export function AgendaWeek({
  clubId,
  date,
  today,
  courtId,
  onCourt,
}: {
  clubId: string;
  date: string;
  today: string;
  /** La cancha elegida, de la URL (`cancha=`): sin ella, la primera. */
  courtId: string | null;
  onCourt: (courtId: string) => void;
}) {
  const monday = mondayOf(date);
  // Bajo ['agenda', clubId]: crear, cancelar o mover un turno ya la invalida, como al Día.
  const week = useQuery({
    queryKey: ['agenda', clubId, 'semana', monday],
    queryFn: () => clubService.agendaWeek(clubId, date),
    refetchOnWindowFocus: false, // La refresca useClubRefresh.
  });
  const now = useNow(60_000);
  const [detailId, setDetailId] = useState<string | null>(null);
  // `day`: la jornada del hueco (el formulario ve sus horarios); la fecha del turno va en `prefill`.
  const [creating, setCreating] = useState<{ day: string; prefill: NewBookingPrefill } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const w = week.data;
  const courts = w ? weekCourts(w) : [];
  const court = courts.find((c) => c.id === courtId) ?? courts[0];
  const grid = w && court ? agendaWeekGrid(w, court.id, now, today) : null;
  const ready = !!grid && grid.to > grid.from;
  const detail = useKeptBooking(detailId, w?.days.flatMap((d) => d.bookings).find((b) => b.id === detailId) ?? null);

  // En el celular entran 3 días: si es esta semana, arranca mostrando hoy; si no, desde el lunes.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const col = el.querySelector<HTMLElement>(`[data-column="${today}"]`);
    el.scrollLeft = col ? col.offsetLeft - HOURS_PX : 0;
  }, [today, monday, ready]);

  if (week.error) {
    return <LoadError message={week.error.message} onRetry={() => week.refetch()} />;
  }
  if (!w) {
    return (
      <div className="mt-4">
        <p role="status" className="sr-only">
          Cargando la semana…
        </p>
        <Skeleton className="h-11 w-56 rounded-full" />
        <Skeleton className="mt-4 h-[28rem] rounded-[var(--radius)]" />
      </div>
    );
  }
  if (!court || !grid) {
    return (
      <p className="mt-6 text-muted-foreground">No hay canchas abiertas esta semana. Revisá los horarios en Club.</p>
    );
  }

  const day = (d: string) => w.days.find((x) => x.date === d);
  const creatingDay = creating ? day(creating.day) : undefined;
  const scale = Math.max(1, MIN_SLOT_PX / court.slotMinutes);

  return (
    <section className="mt-4">
      {courts.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mr-0 md:pr-0" role="group" aria-label="Cancha">
          {courts.map((c) => (
            <Chip key={c.id} active={c.id === court.id} onClick={() => onCourt(c.id)}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}

      {!ready ? (
        <p className="mt-4 text-muted-foreground">{court.name} no abre esta semana. Revisá sus horarios en Club.</p>
      ) : (
        <>
          {/* En el celular chico el encabezado ya ocupa mucho: la ayuda va desde tablet. */}
          <p className="mt-3 text-[13px] text-muted-foreground max-sm:hidden">
            Tocá un turno para ver el detalle, o un horario libre para cargar uno ahí.
            <span className="md:hidden"> Deslizá para ver los otros días.</span>
          </p>
          <TimeGrid
            from={grid.from}
            to={grid.to}
            scale={scale}
            scrollerRef={scroller}
            label={`Semana de ${court.name}`}
            columns={grid.days.map((d) => {
              const { day: n } = dayParts(d.date);
              const label = WEEK.find((x) => x.day === new Date(`${d.date}T12:00:00Z`).getUTCDay())?.label;
              return {
                key: d.date,
                header: (
                  <span className={cn(d.isToday && 'rounded-full bg-primary px-2 py-0.5 text-primary-foreground')}>
                    {label} {n}
                    {d.isToday && <span className="sr-only"> (hoy)</span>}
                  </span>
                ),
                headerClassName: d.isPast ? 'font-semibold text-muted-foreground' : undefined,
                open: d.open,
                pastUntil: d.pastUntil,
                children: (y) => (
                  <WeekDayItems
                    day={d}
                    y={y}
                    timezone={w.timezone}
                    onOpen={setDetailId}
                    onFree={(f) => setCreating({ day: d.date, prefill: freePrefill(court.id, f, w.timezone) })}
                  />
                ),
              };
            })}
          />
        </>
      )}

      {detail && (
        <BookingDetail
          clubId={clubId}
          booking={detail}
          courtName={courts.find((c) => c.id === detail.courtId)?.name ?? ''}
          timezone={w.timezone}
          autoStart={w.days.some((d) => d.courts.some((c) => c.id === detail.courtId && c.autoStart))}
          next={nextOnCourt(w.days.find((d) => d.bookings.some((b) => b.id === detail.id))?.bookings ?? [], detail)}
          onClose={() => setDetailId(null)}
        />
      )}
      {creating && creatingDay && (
        <NewBookingSheet
          clubId={clubId}
          agenda={{ ...creatingDay, timezone: w.timezone }}
          prefill={creating.prefill}
          onClose={() => setCreating(null)}
        />
      )}
    </section>
  );
}
