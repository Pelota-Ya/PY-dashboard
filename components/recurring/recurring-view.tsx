'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ClubSwitch } from '@/components/layout/club-switch';
import { RecurringCard } from '@/components/recurring/recurring-card';
import { RecurringRequests } from '@/components/recurring/recurring-requests';
import { RecurringSheet } from '@/components/recurring/recurring-sheet';
import { type RecurringViewMode, ViewSwitch } from '@/components/recurring/view-switch';
import { WeekGrid } from '@/components/recurring/week-grid';
import { ClubCalendar } from '@/components/recurring/club-calendar';
import { Button, SectionLabel } from '@/components/ui-pasto';
import { plural } from '@/lib/agenda';
import { localDate } from '@/lib/format';
import { clampMonth } from '@/lib/recurring-calendar';
import { toTime } from '@/lib/schemas/court';
import { countConflicts, DAY_NAMES, groupByWeekday } from '@/lib/recurring';
import { clubService, recurringService } from '@/lib/services/panel.service';

/** Turnos fijos del club por día de la semana, con alta, fechas salteadas, baja y choques para resolver. */
export function RecurringView({ clubId }: { clubId: string }) {
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const list = useQuery({ queryKey: ['recurring', clubId], queryFn: () => recurringService.list(clubId) });
  // false = cerrado; true = vacío; con datos = desde un hueco de la Semana.
  const [creating, setCreating] = useState<boolean | { courtId: string; dayOfWeek: number; time: string }>(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  // Vista y cancha en la URL: recargar o compartir no las pierde.
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const vista = params.get('vista');
  const view: RecurringViewMode = vista === 'semana' || vista === 'calendario' ? vista : 'lista';
  const setParams = (next: { vista?: RecurringViewMode; cancha?: string; mes?: string }) => {
    const q = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) q.set(k, v);
    if (q.get('vista') !== 'semana') q.delete('cancha');
    if (q.get('vista') !== 'calendario') q.delete('mes');
    if (q.get('vista') === 'lista') q.delete('vista');
    router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  // Desde la Semana se toca un turno fijo: se lo muestra en la Lista.
  useEffect(() => {
    if (view !== 'lista' || !highlighted) return;
    document.getElementById(`turno-fijo-${highlighted}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // El resaltado es para encontrarla: después de unos segundos se va.
    const t = setTimeout(() => setHighlighted(null), 4000);
    return () => clearTimeout(t);
  }, [view, highlighted]);

  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';
  const today = localDate(new Date().toISOString(), tz);
  const activeCourts = (courts.data ?? []).filter((c) => c.active);
  const rules = list.data ?? [];
  const conflicts = countConflicts(rules);
  const error = club.error ?? courts.error ?? list.error;
  const loading = club.isLoading || courts.isLoading || list.isLoading;
  const ready = club.isSuccess && courts.isSuccess && list.isSuccess;

  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-16">
      <ClubSwitch name={club.data?.name ?? ''} className="text-[13px] text-muted-foreground md:hidden" />
      <h1 className="text-[28px] font-bold">Turnos fijos</h1>
      <p className="text-sm text-muted-foreground">Se agendan solos las próximas 4 semanas.</p>

      {loading && <p className="mt-6 text-muted-foreground">Cargando turnos fijos…</p>}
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
        <p
          role="status"
          className="mt-4 flex gap-2 rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3.5 text-sm"
        >
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <span>
            <b>
              {conflicts} {plural(conflicts, 'fecha no se pudo agendar', 'fechas no se pudieron agendar')}
            </b>{' '}
            porque {plural(conflicts, 'choca', 'chocan')} con otra reserva o un bloqueo. Avisale al cliente y tocá{' '}
            <b>Saltear</b> o <b>Ya lo resolví</b>.
          </span>
        </p>
      )}

      {ready && activeCourts.length === 0 && (
        <p className="mt-6 text-muted-foreground">Primero cargá una cancha en Club.</p>
      )}
      {ready && view === 'lista' && activeCourts.length > 0 && rules.length === 0 && (
        <p className="mt-6 text-muted-foreground">
          Todavía no hay turnos fijos. Cargá los que ya tenés anotados (&quot;los del martes a las 21&quot;) y se
          agendan solos.
        </p>
      )}

      {ready && activeCourts.length > 0 && <ViewSwitch value={view} onChange={(vista) => setParams({ vista })} />}

      {ready && view === 'semana' && activeCourts.length > 0 && (
        <WeekGrid
          courts={activeCourts}
          courtId={params.get('cancha') ?? activeCourts[0].id}
          rules={rules}
          onCourt={(cancha) => setParams({ cancha })}
          onFree={(dayOfWeek, minute) =>
            setCreating({
              courtId: params.get('cancha') ?? activeCourts[0].id,
              dayOfWeek,
              time: toTime(minute),
            })
          }
          onRule={(id) => {
            setHighlighted(id);
            setParams({ vista: 'lista' });
          }}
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
        />
      )}

      {ready && view === 'lista' && (
        <RecurringRequests clubId={clubId} clubName={club.data.name} courts={courts.data} timezone={tz} />
      )}

      {view === 'lista' &&
        groupByWeekday(rules).map((g) => (
          <section key={g.dayOfWeek} aria-labelledby={`day-${g.dayOfWeek}`}>
            <SectionLabel id={`day-${g.dayOfWeek}`}>{DAY_NAMES[g.dayOfWeek]}</SectionLabel>
            <div className="flex flex-col gap-3">
              {g.items.map((r) => (
                <RecurringCard key={r.id} clubId={clubId} rule={r} timezone={tz} highlighted={r.id === highlighted} />
              ))}
            </div>
          </section>
        ))}

      {ready && activeCourts.length > 0 && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="fixed right-5 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 font-bold text-primary-foreground shadow-lg md:bottom-8"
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
    </main>
  );
}
