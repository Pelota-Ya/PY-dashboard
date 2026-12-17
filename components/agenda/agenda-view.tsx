'use client';

import { useKeptBooking } from '@/hooks/use-kept-booking';
import { Plus, XCircle } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AgendaList } from '@/components/agenda/agenda-list';
import { AgendaSkeleton } from '@/components/agenda/agenda-skeleton';
import { BookingDetail } from '@/components/agenda/booking-detail';
import { CourtFilter } from '@/components/agenda/court-filter';
import { DayGrid } from '@/components/agenda/day-grid';
import { EntryCard } from '@/components/agenda/entry-card';
import { DayNav } from '@/components/day-nav';
import { NewBookingSheet, type NewBookingPrefill } from '@/components/agenda/new-booking-sheet';
import { Card, Chip, press } from '@/components/ui-pasto';
import { useDayAgenda } from '@/hooks/use-day-agenda';
import { useIsDesktop } from '@/hooks/use-is-desktop';
import { useNow } from '@/hooks/use-now';
import {
  buildEntries,
  countCancelled,
  fullHours,
  INACTIVE_COURT,
  plural,
  summarize,
  type AgendaEntry,
} from '@/lib/agenda';
import { agendaDayGrid } from '@/lib/agenda-day';
import { readDate } from '@/lib/agenda-url';
import { freePrefill } from '@/lib/agenda-week';
import { formatDayShort, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * La vista Día: los turnos y los huecos libres. En el celular, una lista por hora; en la compu, una grilla con todas
 * las canchas lado a lado. `switcher`: Día | Semana | Mes.
 * Lo del turno en juego está en Cronómetros y los avisos en la campana: acá solo la agenda.
 */
export function AgendaView({ clubId, switcher }: { clubId: string; switcher?: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { agenda, tz, today, date, loading, loadError, retry } = useDayAgenda(clubId, readDate(params.get('fecha')));
  const [courtFilter, setCourtFilter] = useState<string | null>(null);
  // Ocultas por defecto: el encargado mira lo que se juega. Se muestran para responder "¿me cancelaron?".
  const [showCancelled, setShowCancelled] = useState(false);
  // Solo el id: el turno se lee de la agenda, así el detalle muestra el estado nuevo después de cada acción.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [creating, setCreating] = useState<NewBookingPrefill | null>(null);
  // Lo que ya pasó deja de contar como libre sin recargar.
  const now = useNow(15_000);

  const goTo = (d: string) => {
    setShowCancelled(false);
    // Historial nativo, no router.replace: no espera al server (~600 ms con señal mala) y Next mantiene
    // useSearchParams al día con replaceState.
    window.history.replaceState(null, '', `${pathname}?fecha=${d}`);
  };
  const a = agenda.data;
  const detail = useKeptBooking(detailId, a?.bookings.find((b) => b.id === detailId) ?? null);
  const desktop = useIsDesktop();
  // En la compu están todas las canchas a la vista: no hay filtro, y uno elegido con la ventana angosta no cuenta.
  const courtId = desktop ? null : courtFilter;
  const entries = a ? buildEntries(a, { courtId, showCancelled, now }) : [];
  const cancelledCount = a ? countCancelled(a, courtId) : 0;
  const grid = a && desktop ? agendaDayGrid(a, now, today) : null;
  const gridReady = !!grid && grid.to > grid.from;
  const summary = a ? summarize(a, now) : null;

  const open = (e: AgendaEntry) => {
    if (e.type === 'booking') setDetailId(e.booking.id);
    else setCreating(freePrefill(e.courtId, e, tz));
  };

  const cancelledLabel = showCancelled ? 'Ocultar canceladas' : `Ver canceladas (${cancelledCount})`;
  const toggleCancelled = () => setShowCancelled((v) => !v);

  return (
    <main className="mx-auto max-w-5xl px-5 pt-3 md:max-w-none md:pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex flex-wrap items-center gap-2">
        <div className="mr-auto min-w-0">
          <h1 className="text-[28px] font-bold md:text-[26px] md:leading-[1.1]">
            {date === today ? `Hoy · ${formatDayShort(date)}` : formatDayShort(date)}
          </h1>
          {/* En la compu el resumen va en un renglón: el alto es para la grilla. */}
          <p className="min-h-5 text-[13px] text-muted-foreground tabular-nums max-md:hidden">
            {summary && (
              <>
                <b className="text-foreground">{summary.bookings}</b> {plural(summary.bookings, 'turno', 'turnos')} ·{' '}
                <b className="text-foreground">{summary.free}</b> {plural(summary.free, 'libre', 'libres')} ·{' '}
                <b className="text-foreground">{formatPrice(summary.estimated)}</b> estimado
              </>
            )}
          </p>
        </div>
        <DayNav date={date} today={today} onChange={goTo} />
        {switcher}
        {cancelledCount > 0 && (
          <Chip active={showCancelled} className="px-3 max-md:hidden" onClick={toggleCancelled}>
            {cancelledLabel}
          </Chip>
        )}
        {/* Flotante en el celular; en la compu, en el encabezado, para no tapar la grilla. */}
        <button
          type="button"
          onClick={() => setCreating({ date })}
          className={cn(
            'fixed right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground shadow-lg',
            'md:static md:h-11 md:rounded-full md:px-4 md:text-sm md:shadow-none',
            press,
            // Invisible hasta tener la agenda, pero con su lugar: el encabezado no salta al cargar.
            !a && 'invisible',
          )}
        >
          <Plus className="size-5" aria-hidden /> Nuevo
        </button>
      </header>

      {summary && (
        <div className="mt-4 grid grid-cols-[1fr_1fr_1.5fr] gap-2 md:hidden">
          {[
            [String(summary.bookings), plural(summary.bookings, 'turno', 'turnos')],
            [String(summary.free), plural(summary.free, 'libre', 'libres')],
            [formatPrice(summary.estimated), 'estimado'],
          ].map(([v, l]) => (
            <Card key={l} className="min-w-0 px-3 py-2.5">
              <p className="font-[family-name:var(--font-display)] text-xl font-extrabold whitespace-nowrap tabular-nums sm:text-2xl">
                {v}
              </p>
              <p className="text-[13px] text-muted-foreground">{l}</p>
            </Card>
          ))}
        </div>
      )}

      {!desktop && a && a.courts.length > 1 && (
        <CourtFilter courts={a.courts} value={courtFilter} onChange={setCourtFilter} />
      )}

      {cancelledCount > 0 && (
        <Chip active={showCancelled} className="mt-3 md:hidden" onClick={toggleCancelled}>
          <XCircle className="size-4" aria-hidden />
          {cancelledLabel}
        </Chip>
      )}

      {loadError && (
        <p role="alert" className="mt-5 text-sm">
          {loadError.message}{' '}
          <button type="button" className="font-bold underline" onClick={retry}>
            Reintentar
          </button>
        </p>
      )}
      {loading && <AgendaSkeleton />}
      {a && (desktop ? !gridReady : entries.length === 0) && (
        <p className="mt-6 text-muted-foreground">
          {desktop || a.courts.length === 0
            ? 'No hay canchas abiertas este día. Revisá los horarios en Club.'
            : 'No quedan horarios libres ni turnos por delante en este día.'}
        </p>
      )}

      {desktop ? (
        <>
          {/* Aparte y no en la grilla: el horario de una cancelada suele estar libre o ya tomado por otro. */}
          {showCancelled && (
            <section aria-label="Canceladas" className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-4">
              {entries.map(
                (e) =>
                  e.type === 'booking' &&
                  e.booking.status === 'cancelled' && (
                    <EntryCard key={e.booking.id} entry={e} timezone={tz} onOpen={() => open(e)} />
                  ),
              )}
            </section>
          )}
          {grid && gridReady && (
            <DayGrid
              grid={grid}
              date={date}
              timezone={tz}
              onOpen={setDetailId}
              onFree={(courtId, free) => setCreating(freePrefill(courtId, free, tz))}
            />
          )}
        </>
      ) : (
        <AgendaList
          entries={entries}
          date={date}
          timezone={tz}
          onOpen={open}
          // Con una cancha filtrada no se sabe si quedan otras: el aviso es del club entero.
          full={a && !courtFilter ? fullHours(a, now) : undefined}
        />
      )}

      {detail && a && (
        <BookingDetail
          clubId={clubId}
          booking={detail}
          courtName={a.courts.find((c) => c.id === detail.courtId)?.name ?? INACTIVE_COURT}
          timezone={tz}
          onClose={() => setDetailId(null)}
        />
      )}
      {creating && a && (
        <NewBookingSheet clubId={clubId} agenda={a} prefill={creating} onClose={() => setCreating(null)} />
      )}
    </main>
  );
}
