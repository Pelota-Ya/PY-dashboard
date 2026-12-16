'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, XCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AgendaList } from '@/components/agenda/agenda-list';
import { AgendaSkeleton } from '@/components/agenda/agenda-skeleton';
import { BookingDetail } from '@/components/agenda/booking-detail';
import { BurstBanner } from '@/components/agenda/burst-banner';
import { DayNav } from '@/components/day-nav';
import { ClubSwitch } from '@/components/layout/club-switch';
import { NewBookingSheet, type NewBookingPrefill } from '@/components/agenda/new-booking-sheet';
import { CourtsNowView } from '@/components/turn-timer/courts-now-view';
import { LiveBar } from '@/components/turn-timer/live-bar';
import { TurnRow } from '@/components/turn-timer/turn-row';
import { ViewSwitch } from '@/components/turn-timer/view-switch';
import { Card, Chip, press } from '@/components/ui-pasto';
import { useNow } from '@/hooks/use-now';
import { useStartTurn } from '@/hooks/use-start-turn';
import { buildEntries, countCancelled, plural, summarize, type AgendaEntry } from '@/lib/agenda';
import { addDays, formatDayShort, formatPrice, formatTime, localDate } from '@/lib/format';
import { clubService } from '@/lib/services/panel.service';
import { hasLiveTurns, inPlay, nextOnCourt, occupiedUntil, turnState } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';
import { readTodayView, type TodayView } from '@/lib/view-preference';

function todayIn(tz: string) {
  return localDate(new Date().toISOString(), tz);
}

/** La vista Día. `switcher`: Día | Semana | Mes, debajo del título. */
export function AgendaView({ clubId, switcher }: { clubId: string; switcher?: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  // La agenda no espera al club: con señal mala sería un viaje más. Hasta tenerlo, "hoy" sale de la zona por defecto
  // (la de casi todos los clubes); si el club usa otra y cambia el día, se pide el que corresponde.
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';
  const today = todayIn(tz);
  const yesterday = addDays(today, -1);
  // Turnos que cruzan la medianoche (23:30–00:30): de madrugada, si ayer todavía hay contadores, Hoy abre en ayer.
  const night = !params.get('fecha') && Number(formatTime(new Date().toISOString(), tz).slice(0, 2)) < 6;
  const lastNight = useQuery({
    queryKey: ['agenda', clubId, yesterday],
    queryFn: () => clubService.agenda(clubId, yesterday),
    enabled: night,
    refetchInterval: 30_000,
  });
  const date =
    params.get('fecha') ?? (night && lastNight.data && hasLiveTurns(lastNight.data, new Date()) ? yesterday : today);
  const [courtFilter, setCourtFilter] = useState<string | null>(null);
  // Ocultas por defecto: el encargado mira lo que se juega. Se muestran para responder "¿me cancelaron?".
  const [showCancelled, setShowCancelled] = useState(false);
  // Solo el id: el turno se lee de la agenda, así el detalle muestra el estado nuevo después de cada acción.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [creating, setCreating] = useState<NewBookingPrefill | null>(null);
  // La vista con la que abre la eligió cada encargado en Configuración (se lee después de montar: está en el celular).
  const [view, setView] = useState<TodayView>('agenda');
  useEffect(() => setView(readTodayView()), []);
  // Los contadores de los turnos en juego se re-dibujan solos.
  const now = useNow(15_000);
  const turn = useStartTurn(clubId);

  // Se refresca sola para ver las reservas online que van entrando.
  const agenda = useQuery({
    queryKey: ['agenda', clubId, date],
    queryFn: () => clubService.agenda(clubId, date),
    enabled: !(night && lastNight.isLoading),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const goTo = (d: string) => {
    setShowCancelled(false);
    // Historial nativo, no router.replace: no espera al server (~600 ms con señal mala) y Next mantiene
    // useSearchParams al día con replaceState.
    window.history.replaceState(null, '', `${pathname}?fecha=${d}`);
  };
  const a = agenda.data;
  // La agenda sale sin esperar al club, pero su error se muestra recién con el club: con un club ajeno el 403 lo explica
  // el layout ("No tenés acceso a este club"), no un "Reintentar" que no va a andar.
  const loadError = club.error ?? (club.isSuccess ? agenda.error : null);
  // "En vivo": hoy, o ayer mientras queden turnos de la noche con contador.
  const live = date === today || (!!a && hasLiveTurns(a, now));
  const courtsView = live && view === 'canchas';
  const detail = a?.bookings.find((b) => b.id === detailId) ?? null;
  const entries = a ? buildEntries(a, { courtId: courtFilter, showCancelled, now }) : [];
  const cancelledCount = a ? countCancelled(a, courtFilter) : 0;
  const summary = a ? summarize(a, now) : null;
  const liveBar = !!a && live && !courtsView && inPlay(a, now).length > 0;
  const courtName = (b: PanelBooking) => a?.courts.find((c) => c.id === b.courtId)?.name ?? '';
  const startTurn = (b: PanelBooking) => turn.start({ booking: b, courtName: courtName(b) });
  const endTurn = (b: PanelBooking) => turn.end({ booking: b, courtName: courtName(b) });
  const renderTurn = (b: PanelBooking, name: string) => {
    if (!a) return null;
    const next = nextOnCourt(a.bookings, b);
    return (
      <TurnRow
        booking={b}
        state={turnState(b, now, next)}
        next={next}
        occupiedUntil={occupiedUntil(a.bookings, b, now)}
        timezone={tz}
        disabled={turn.pending}
        onStart={() => turn.start({ booking: b, courtName: name })}
      />
    );
  };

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
    <main className="mx-auto max-w-5xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <ClubSwitch name={club.error ? '' : club.data?.name} className="text-[13px] text-muted-foreground" />
          <h1 className="text-[28px] font-bold">
            {date === today ? `Hoy · ${formatDayShort(date)}` : formatDayShort(date)}
          </h1>
        </div>
        <DayNav date={date} today={today} onChange={goTo} />
      </header>
      {switcher}

      {live && a && <ViewSwitch value={view} onChange={setView} />}

      {summary && !courtsView && (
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

      {club.isSuccess && <BurstBanner clubId={clubId} timezone={tz} date={date} />}

      {a && !courtsView && a.courts.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pr-10 pb-1 max-lg:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)]">
          <Chip active={courtFilter === null} onClick={() => setCourtFilter(null)}>
            Todas
          </Chip>
          {a.courts.map((c) => (
            <Chip key={c.id} active={courtFilter === c.id} onClick={() => setCourtFilter(c.id)}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}

      {cancelledCount > 0 && !courtsView && (
        <Chip active={showCancelled} className="mt-3" onClick={() => setShowCancelled((v) => !v)}>
          <XCircle className="size-4" aria-hidden />
          {showCancelled ? 'Ocultar canceladas' : `Ver canceladas (${cancelledCount})`}
        </Chip>
      )}

      {loadError && (
        <p role="alert" className="mt-5 text-sm">
          {loadError.message}{' '}
          <button
            type="button"
            className="font-bold underline"
            onClick={() => (club.error ? club.refetch() : agenda.refetch())}
          >
            Reintentar
          </button>
        </p>
      )}
      {/* El club solo cuenta mientras no hay agenda: ahora pueden llegar en cualquier orden. */}
      {((club.isLoading && !a) || agenda.isLoading || (night && lastNight.isLoading)) && (
        <AgendaSkeleton live={date === today} />
      )}
      {a && a.recurringConflicts.length > 0 && (
        <div
          role="status"
          className="mt-4 rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3.5 text-sm"
        >
          <b>
            {a.recurringConflicts.length === 1
              ? '1 turno fijo no se pudo agendar'
              : `${a.recurringConflicts.length} turnos fijos no se pudieron agendar`}
          </b>{' '}
          porque {plural(a.recurringConflicts.length, 'choca', 'chocan')} con otra reserva o un bloqueo:{' '}
          {[...a.recurringConflicts]
            .sort((x, y) => x.startsAt.localeCompare(y.startsAt))
            .map((c) => `${c.label ?? c.customerName} (${formatTime(c.startsAt, tz)})`)
            .join(', ')}
          . {a.recurringConflicts.length === 1 ? 'Avisale o buscale otra cancha.' : 'Avisales o buscales otra cancha.'}
          <Link
            href={`/${clubId}/turnos-fijos`}
            className="mt-1 flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
          >
            Resolver en Turnos fijos
          </Link>
        </div>
      )}
      {a && !courtsView && entries.length === 0 && (
        <p className="mt-6 text-muted-foreground">
          {a.courts.length === 0
            ? 'No hay canchas abiertas este día. Revisá los horarios en Club.'
            : 'No quedan horarios libres ni turnos por delante en este día.'}
        </p>
      )}

      {a && courtsView && (
        <CourtsNowView
          agenda={a}
          now={now}
          onOpen={(b) => setDetailId(b.id)}
          onStart={startTurn}
          onEnd={endTurn}
          disabled={turn.pending}
        />
      )}
      {!courtsView && (
        <AgendaList
          entries={entries}
          date={date}
          timezone={tz}
          onOpen={open}
          renderTurn={live ? renderTurn : undefined}
        />
      )}
      {/* Montada siempre en vivo (se oculta sola si no hay nada en juego): así la hoja no se cierra si el último termina. */}
      {a && live && !courtsView && <LiveBar agenda={a} now={now} onOpen={(b) => setDetailId(b.id)} />}
      {/* Lugar para que la barra en vivo y "Nuevo" no tapen el último turno. */}
      {liveBar && <div aria-hidden className="h-16 md:hidden" />}

      {a && (
        <button
          type="button"
          onClick={() => setCreating({ date })}
          className={cn(
            'fixed right-5 z-10 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground shadow-lg md:bottom-8',
            press,
            // Con la barra en vivo, "Nuevo" sube para no taparla.
            liveBar
              ? 'bottom-[calc(10rem+env(safe-area-inset-bottom))]'
              : 'bottom-[calc(6rem+env(safe-area-inset-bottom))]',
          )}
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
