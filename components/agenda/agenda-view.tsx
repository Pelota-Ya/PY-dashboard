'use client';

import { useKeptBooking } from '@/hooks/use-kept-booking';
import { Plus, XCircle } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AgendaList } from '@/components/agenda/agenda-list';
import { AgendaSkeleton } from '@/components/agenda/agenda-skeleton';
import { BookingDetail } from '@/components/agenda/booking-detail';
import { CourtFilter } from '@/components/agenda/court-filter';
import { DayNav } from '@/components/day-nav';
import { NewBookingSheet, type NewBookingPrefill } from '@/components/agenda/new-booking-sheet';
import { Card, Chip, press } from '@/components/ui-pasto';
import { useDayAgenda } from '@/hooks/use-day-agenda';
import { useNow } from '@/hooks/use-now';
import { buildEntries, countCancelled, fullHours, plural, summarize, type AgendaEntry } from '@/lib/agenda';
import { formatDayShort, formatPrice, formatTime, localDate } from '@/lib/format';

/**
 * La vista Día: los turnos y los huecos libres. `switcher`: Día | Semana | Mes, debajo del título.
 * Lo del turno en juego está en Cronómetros y los avisos en la campana: acá solo la agenda.
 */
export function AgendaView({ clubId, switcher }: { clubId: string; switcher?: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { agenda, tz, today, date, loading, loadError, retry } = useDayAgenda(clubId, params.get('fecha'));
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
  const entries = a ? buildEntries(a, { courtId: courtFilter, showCancelled, now }) : [];
  const cancelledCount = a ? countCancelled(a, courtFilter) : 0;
  const summary = a ? summarize(a, now) : null;

  const open = (e: AgendaEntry) => {
    if (e.type === 'booking') setDetailId(e.booking.id);
    else
      setCreating({
        courtId: e.courtId,
        date: localDate(e.startsAt, tz),
        time: formatTime(e.startsAt, tz),
        price: e.price,
      });
  };

  return (
    <main className="mx-auto max-w-5xl px-5 pt-3 md:pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold">
            {date === today ? `Hoy · ${formatDayShort(date)}` : formatDayShort(date)}
          </h1>
        </div>
        <DayNav date={date} today={today} onChange={goTo} />
      </header>
      {switcher}

      {summary && (
        <div className="mt-4 grid grid-cols-[1fr_1fr_1.5fr] gap-2">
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

      {a && a.courts.length > 1 && <CourtFilter courts={a.courts} value={courtFilter} onChange={setCourtFilter} />}

      {cancelledCount > 0 && (
        <Chip active={showCancelled} className="mt-3" onClick={() => setShowCancelled((v) => !v)}>
          <XCircle className="size-4" aria-hidden />
          {showCancelled ? 'Ocultar canceladas' : `Ver canceladas (${cancelledCount})`}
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
      {a && entries.length === 0 && (
        <p className="mt-6 text-muted-foreground">
          {a.courts.length === 0
            ? 'No hay canchas abiertas este día. Revisá los horarios en Club.'
            : 'No quedan horarios libres ni turnos por delante en este día.'}
        </p>
      )}

      <AgendaList
        entries={entries}
        date={date}
        timezone={tz}
        onOpen={open}
        // Con una cancha filtrada no se sabe si quedan otras: el aviso es del club entero.
        full={a && !courtFilter ? fullHours(a, now) : undefined}
      />
      {a && (
        <button
          type="button"
          onClick={() => setCreating({ date })}
          className={`fixed right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground shadow-lg md:bottom-8 ${press}`}
        >
          <Plus className="size-5" aria-hidden /> Nuevo
        </button>
      )}

      {detail && a && (
        <BookingDetail
          clubId={clubId}
          booking={detail}
          courtName={a.courts.find((c) => c.id === detail.courtId)?.name ?? ''}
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
