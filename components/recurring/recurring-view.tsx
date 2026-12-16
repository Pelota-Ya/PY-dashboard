'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ClubSwitch } from '@/components/layout/club-switch';
import { MoveDateSheet } from '@/components/recurring/move-date-sheet';
import { RecurringDay } from '@/components/recurring/recurring-day';
import { RecurringDetail } from '@/components/recurring/recurring-detail';
import { RecurringEditSheet } from '@/components/recurring/recurring-edit-sheet';
import { RecurringRequests } from '@/components/recurring/recurring-requests';
import { RecurringSheet } from '@/components/recurring/recurring-sheet';
import { RecurringSkeleton } from '@/components/recurring/recurring-skeleton';
import { type RecurringViewMode, ViewSwitch } from '@/components/recurring/view-switch';
import { WeekGrid } from '@/components/recurring/week-grid';
import { ClubCalendar } from '@/components/recurring/club-calendar';
import { Button, Chip, press } from '@/components/ui-pasto';
import { plural } from '@/lib/agenda';
import { formatDayShort, localDate } from '@/lib/format';
import { clampDay, clampMonth, conflictDates } from '@/lib/recurring-calendar';
import type { MoveTarget } from '@/lib/recurring-move';
import { toTime } from '@/lib/schemas/court';
import { countConflicts } from '@/lib/recurring';
import { clubService, recurringService } from '@/lib/services/panel.service';

type NewRecurring = { courtId?: string; dayOfWeek: number; time?: string; startsOn?: string };

/** Turnos fijos del club: el día (Lista), la semana de una cancha o el mes, con alta, baja y choques para resolver. */
export function RecurringView({ clubId }: { clubId: string }) {
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const list = useQuery({ queryKey: ['recurring', clubId], queryFn: () => recurringService.list(clubId) });
  // false = cerrado; true = vacío; con datos = desde un hueco de la Semana o un día de la Lista.
  const [creating, setCreating] = useState<boolean | NewRecurring>(false);
  // Solo el id: el turno fijo se lee de la lista, así el detalle muestra lo nuevo después de cada acción.
  const [detailId, setDetailId] = useState<string | null>(null);
  // Editando: la hoja de edición reemplaza al detalle y, al cerrarla, se vuelve al detalle con lo nuevo.
  const [editing, setEditing] = useState(false);
  // Cambiar una sola fecha: reemplaza a lo que esté abierto y, al cerrarla, se vuelve ahí.
  const [moving, setMoving] = useState<MoveTarget | null>(null);
  // Desde el aviso de choques: al llegar al día, se muestra la fila que choca.
  // Guarda la fecha destino: la URL cambia un render después, y recién ahí está la fila.
  const [jump, setJump] = useState<string | null>(null);
  // Vista, día, cancha y mes en la URL: recargar o compartir no los pierde.
  const params = useSearchParams();
  const pathname = usePathname();
  const vista = params.get('vista');
  const view: RecurringViewMode = vista === 'semana' || vista === 'calendario' ? vista : 'lista';
  const setParams = (next: { vista?: RecurringViewMode; cancha?: string; mes?: string; fecha?: string }) => {
    const q = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) q.set(k, v);
    if (q.get('vista') && q.get('vista') !== 'lista') q.delete('fecha');
    if (q.get('vista') !== 'semana') q.delete('cancha');
    if (q.get('vista') !== 'calendario') q.delete('mes');
    if (q.get('vista') === 'lista') q.delete('vista');
    // Historial nativo, no router.replace: no espera al server (~600 ms con señal mala) y Next mantiene
    // useSearchParams al día con replaceState.
    window.history.replaceState(null, '', q.size ? `${pathname}?${q}` : pathname);
  };
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';
  const today = localDate(new Date().toISOString(), tz);
  const activeCourts = (courts.data ?? []).filter((c) => c.active);
  const rules = list.data ?? [];
  const conflicts = countConflicts(rules);
  const date = clampDay(params.get('fecha'), today);
  const detail = rules.find((r) => r.id === detailId) ?? null;
  // Desde la Lista, el alta arranca en el día que se está mirando (manda sobre el borrador). La hora se vacía: la del
  // borrador era de otro día y puede no existir en este.
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  const newOnDay = () => setCreating({ dayOfWeek: dow, startsOn: date, time: '' });
  // Si el turno fijo abierto deja de estar (lo dieron de baja en otro dispositivo), se cierra el detalle.
  useEffect(() => {
    if (list.isSuccess && detailId && !detail) {
      setDetailId(null);
      setEditing(false);
    }
  }, [list.isSuccess, detailId, detail]);
  const error = club.error ?? courts.error ?? list.error;
  const loading = club.isLoading || courts.isLoading || list.isLoading;
  const ready = club.isSuccess && courts.isSuccess && list.isSuccess;

  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-16">
      <ClubSwitch name={club.error ? '' : club.data?.name} className="text-[13px] text-muted-foreground md:hidden" />
      <h1 className="text-[28px] font-bold">Turnos fijos</h1>
      <p className="text-sm text-muted-foreground">Se agendan solos las próximas 4 semanas.</p>

      {loading && <RecurringSkeleton />}
      {error && (
        <div role="alert" className="mt-6 flex flex-col gap-2">
          <p>{error.message}</p>
          <Button
            variant="ghost"
            size="md"
            className="self-start"
            onClick={() => {
              void club.refetch();
              void courts.refetch();
              void list.refetch();
            }}
          >
            Reintentar
          </Button>
        </div>
      )}

      {ready && conflicts > 0 && (
        <div
          role="status"
          className="mt-4 flex gap-2 rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3.5 text-sm"
        >
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <span>
            <b>
              {conflicts} {plural(conflicts, 'fecha no se pudo agendar', 'fechas no se pudieron agendar')}
            </b>{' '}
            porque {plural(conflicts, 'choca', 'chocan')} con otra reserva o un bloqueo. Avisale al cliente y, en ese
            día, tocá <b>Saltear</b> o <b>Ya lo resolví</b>.
            <span className="mt-2 flex flex-wrap gap-2">
              {conflictDates(rules, tz).map((d) => (
                <Chip
                  key={d}
                  className="bg-card"
                  onClick={() => {
                    setParams({ vista: 'lista', fecha: d });
                    setJump(d);
                  }}
                >
                  Ver el {formatDayShort(d)}
                </Chip>
              ))}
            </span>
          </span>
        </div>
      )}

      {ready && activeCourts.length === 0 && (
        <p className="mt-6 text-muted-foreground">Primero cargá una cancha en Club.</p>
      )}
      {ready && view === 'lista' && activeCourts.length > 0 && rules.length === 0 && (
        <div className="mt-6">
          <p className="text-muted-foreground">
            Todavía no hay turnos fijos. Cargá los que ya tenés anotados (&quot;los del martes a las 21&quot;) y se
            agendan solos.
          </p>
          <Button size="md" className="mt-3" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> Cargar turno fijo
          </Button>
        </div>
      )}

      {ready && activeCourts.length > 0 && <ViewSwitch value={view} onChange={(vista) => setParams({ vista })} />}

      {ready && view === 'semana' && activeCourts.length > 0 && (
        <WeekGrid
          courts={activeCourts}
          courtId={params.get('cancha') ?? activeCourts[0].id}
          rules={rules}
          today={today}
          onCourt={(cancha) => setParams({ cancha })}
          onFree={(dayOfWeek, minute) =>
            setCreating({
              courtId: params.get('cancha') ?? activeCourts[0].id,
              dayOfWeek,
              time: toTime(minute),
            })
          }
          onRule={setDetailId}
        />
      )}

      {ready && view === 'calendario' && activeCourts.length > 0 && (
        <ClubCalendar
          clubId={clubId}
          rules={rules}
          month={clampMonth(params.get('mes'), today)}
          today={today}
          timezone={tz}
          onMonth={(mes) => setParams({ mes })}
          onMove={setMoving}
        />
      )}

      {ready && view === 'lista' && (
        <RecurringRequests clubId={clubId} clubName={club.data.name} courts={courts.data} timezone={tz} />
      )}

      {ready && view === 'lista' && activeCourts.length > 0 && rules.length > 0 && (
        <RecurringDay
          clubId={clubId}
          rules={rules}
          date={date}
          today={today}
          timezone={tz}
          onDate={(fecha) => setParams({ fecha })}
          onOpen={setDetailId}
          onMove={setMoving}
          onNew={newOnDay}
          jumpToConflict={jump === date}
          onJumped={() => setJump(null)}
        />
      )}

      {/* Con la lista vacía la acción ya está en "Cargar turno fijo": no se repite flotando. */}
      {ready && activeCourts.length > 0 && !(view === 'lista' && rules.length === 0) && (
        <button
          type="button"
          onClick={() => (view === 'lista' ? newOnDay() : setCreating(true))}
          className={`fixed right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground shadow-lg md:bottom-8 ${press}`}
        >
          <Plus className="size-5" aria-hidden /> Nuevo<span className="sr-only"> turno fijo</span>
        </button>
      )}

      {creating && (
        <RecurringSheet
          clubId={clubId}
          courts={activeCourts}
          timezone={tz}
          today={today}
          initial={typeof creating === 'object' ? creating : undefined}
          onClose={() => setCreating(false)}
        />
      )}
      {detail && !editing && !moving && (
        <RecurringDetail
          clubId={clubId}
          rule={detail}
          timezone={tz}
          onEdit={() => setEditing(true)}
          onMove={setMoving}
          onClose={() => setDetailId(null)}
        />
      )}
      {detail && editing && (
        <RecurringEditSheet
          clubId={clubId}
          rule={detail}
          // Su cancha aunque esté inactiva: si no, el selector mostraría otra.
          courts={(courts.data ?? []).filter((c) => c.active || c.id === detail.courtId)}
          timezone={tz}
          today={today}
          onClose={(savedId) => {
            // Un cambio desde más adelante parte el turno fijo: se vuelve al detalle del que quedó con lo nuevo.
            if (savedId) setDetailId(savedId);
            setEditing(false);
          }}
        />
      )}
      {moving && <MoveDateSheet clubId={clubId} target={moving} onClose={() => setMoving(null)} />}
    </main>
  );
}
