'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Banknote, LayoutGrid, Lock, Smartphone, type LucideIcon } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ClubSwitch } from '@/components/layout/club-switch';
import { CourtsPanel } from '@/components/stats/courts-panel';
import { Delta } from '@/components/stats/delta';
import { Heatmap } from '@/components/stats/heatmap';
import { NoShowsPanel } from '@/components/stats/no-shows-panel';
import { SourcesPanel } from '@/components/stats/sources-panel';
import { StatsEmpty } from '@/components/stats/stats-empty';
import { Button, ButtonLink, Card, Chip, Skeleton, SkeletonLine } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { ApiError } from '@/lib/api-client';
import { plural } from '@/lib/agenda';
import { formatPrice } from '@/lib/format';
import { SPORTS } from '@/lib/schemas/court';
import { clubService, statsService } from '@/lib/services/panel.service';
import { compareLabel, delta, formatMoneyShort, formatPercent, hourLabel, PERIODS, WEEKDAY_SHORT } from '@/lib/stats';
import type { StatsPeriod } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

type Tab = 'horarios' | 'canchas' | 'online' | 'faltazos';
const TABS: { value: Tab; label: string }[] = [
  { value: 'horarios', label: 'Horarios' },
  { value: 'canchas', label: 'Canchas' },
  { value: 'online', label: 'Online' },
  { value: 'faltazos', label: 'Faltazos' },
];

/**
 * Resumen del club (propuesta M1 "Tablero"): 4 números con su comparación y un gráfico por pregunta. En el celular y
 * la tablet se ve un gráfico por vez con pestañas; en la compu, todos juntos. Tocar un número lleva a su gráfico.
 */
export function StatsView({ clubId }: { clubId: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  // El período va en la URL (?periodo=): se puede compartir el link o volver con "atrás" sin perderlo.
  const period: StatsPeriod = PERIODS.find((p) => p.value === params.get('periodo'))?.value ?? 'last_4_weeks';
  // Historial nativo, como la agenda: no espera al server y Next mantiene useSearchParams al día.
  const setPeriod = (p: StatsPeriod) =>
    window.history.replaceState(null, '', p === 'last_4_weeks' ? pathname : `${pathname}?periodo=${p}`);
  const access = useClubRole(clubId);
  const qc = useQueryClient();
  const [sport, setSport] = useState<string | undefined>();
  const [tab, setTab] = useState<Tab>('horarios');
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const stats = useQuery({
    queryKey: ['stats', clubId, period, sport],
    queryFn: () => statsService.get(clubId, period, sport),
    enabled: access.canSeeStats,
    // Al cambiar de filtro queda lo anterior atenuado: no parpadea a "cargando".
    placeholderData: keepPreviousData,
  });
  const sports = [...new Set((courts.data ?? []).filter((c) => c.active).map((c) => c.sportCode))];
  // El dueño le quitó el acceso hace poco y `me` sigue en caché: se recarga y aparece la pantalla de sin acceso.
  const forbidden = stats.error instanceof ApiError && stats.error.code === 'STATS_FORBIDDEN';
  useEffect(() => {
    if (forbidden) void qc.invalidateQueries({ queryKey: ['me'] });
  }, [forbidden, qc]);
  const s = stats.data;
  const loadError = stats.error ?? access.error;
  const cur = s?.current;
  // Sin turnos ofrecidos ni reservas antes no hay contra qué comparar (club nuevo).
  const prev = s && (s.previous.openSlots > 0 || s.previous.bookings > 0) ? s.previous : null;
  const vs = s ? compareLabel(s) : '';
  // Mientras carga otro filtro se ven los datos viejos atenuados: el vacío y los rótulos salen de lo que se muestra.
  const empty = !!s && !stats.isPlaceholderData && !sport && s.current.bookings === 0 && s.previous.bookings === 0;
  const shownLabel = PERIODS.find((p) => p.value === s?.period)?.label ?? '';

  // El panel de otra pestaña está oculto: se baja hasta él recién cuando ya se muestra.
  const pendingScroll = useRef<Tab | null>(null);
  const scrollTo = (t: Tab) =>
    document.getElementById(`panel-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  useEffect(() => {
    if (pendingScroll.current !== tab) return;
    pendingScroll.current = null;
    scrollTo(tab);
  }, [tab]);
  const go = (t: Tab) => {
    if (t === tab) return scrollTo(t);
    pendingScroll.current = t;
    setTab(t);
  };

  const kpis: { tab: Tab; icon: LucideIcon; label: string; value: string; sub: string; d: ReturnType<typeof delta> }[] =
    cur
      ? [
          {
            tab: 'horarios',
            icon: LayoutGrid,
            label: 'Ocupación',
            value: formatPercent(cur.occupancy),
            sub: 'de los turnos que abriste',
            d: prev && delta(cur.occupancy, prev.occupancy, 'pts'),
          },
          {
            tab: 'canchas',
            icon: Banknote,
            label: 'Ingresos estimados',
            value: formatMoneyShort(cur.income, formatPrice),
            sub: 'por turnos reservados',
            d: prev && delta(cur.income, prev.income, 'pct'),
          },
          {
            tab: 'online',
            icon: Smartphone,
            label: 'Reservas online',
            value: String(cur.bySource.web),
            sub: `${formatPercent(cur.bySource.web / (cur.bookings || 1))} de ${cur.bookings} ${plural(cur.bookings, 'reserva', 'reservas')}`,
            d: prev && delta(cur.bySource.web / (cur.bookings || 1), prev.bySource.web / (prev.bookings || 1), 'pts'),
          },
          {
            tab: 'faltazos',
            icon: Ban,
            label: 'Faltazos',
            value: String(cur.noShows),
            sub: `${formatPrice(cur.lostIncome)} sin cobrar`,
            d: prev && delta(cur.noShows, prev.noShows, 'abs', true),
          },
        ]
      : [];

  const panel = (t: Tab, title: string, children: React.ReactNode, className = '') => (
    <Card
      key={t}
      id={`panel-${t}`}
      role="region"
      aria-labelledby={`h-${t}`}
      className={cn('min-w-0 scroll-mt-4 p-4 md:p-5', tab !== t && 'hidden lg:block', className)}
    >
      <h2 id={`h-${t}`} className="mb-1 text-[22px] font-bold">
        {title}
      </h2>
      {children}
    </Card>
  );

  // Hasta saber si puede verlo, solo el esqueleto: si no, un encargado sin acceso ve un instante el selector.
  if (access.isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <StatsSkeleton />
      </main>
    );
  }
  if (!access.error && !access.canSeeStats) {
    return (
      <main className="mx-auto flex max-w-sm flex-col items-center gap-3 px-5 pt-16 text-center">
        <span className="grid size-20 place-items-center rounded-3xl bg-secondary text-primary">
          <Lock className="size-10" aria-hidden />
        </span>
        <h1 className="text-[26px] font-bold">El resumen es del dueño</h1>
        <p className="text-muted-foreground">
          Muestra la ocupación, los ingresos y los faltazos del club. Si lo necesitás, pedile al dueño que te dé acceso
          desde Club → Equipo.
        </p>
        <ButtonLink href={`/${clubId}/hoy`} size="md" className="mt-2">
          Ir a la agenda
        </ButtonLink>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-16">
      <ClubSwitch name={club.error ? '' : club.data?.name} className="text-[13px] text-muted-foreground md:hidden" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold md:text-[34px]">Resumen</h1>
          <p className="text-sm text-muted-foreground">
            {cur && !empty ? `${shownLabel} contra ${vs}` : 'Cómo le va a tu club'}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center">
          <div role="group" aria-label="Período" className="flex rounded-xl bg-muted p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                aria-pressed={period === p.value}
                onClick={() => setPeriod(p.value)}
                className={cn(
                  'min-h-11 flex-1 rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground',
                  period === p.value && 'bg-card text-foreground shadow-sm',
                )}
              >
                {p.short}
              </button>
            ))}
          </div>
          {sports.length > 1 && (
            <div role="group" aria-label="Deporte" className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
              <Chip active={!sport} onClick={() => setSport(undefined)}>
                Todo
              </Chip>
              {sports.map((code) => (
                <Chip key={code} active={sport === code} onClick={() => setSport(code)}>
                  {SPORTS[code] ?? code}
                </Chip>
              ))}
            </div>
          )}
        </div>
      </div>

      {stats.isLoading && <StatsSkeleton />}
      {loadError && !s && (
        <div role="alert" className="mt-6 flex flex-col gap-2">
          <h2 className="text-xl font-bold">No pudimos cargar el resumen</h2>
          <p className="text-muted-foreground">{loadError.message}</p>
          <Button
            variant="ghost"
            size="md"
            className="self-start"
            // Sin permisos cargados no se pide el resumen: se reintenta lo que falló.
            onClick={() => void (stats.error ? stats.refetch() : qc.refetchQueries({ queryKey: ['me'] }))}
          >
            Reintentar
          </Button>
        </div>
      )}
      {empty && <StatsEmpty slug={club.data?.slug} period={shownLabel} />}

      {cur && !empty && (
        <div
          className={cn('mt-4 transition-opacity', stats.isPlaceholderData && 'opacity-60')}
          aria-busy={stats.isFetching}
        >
          <div role="group" aria-label="Números del período" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {kpis.map((k) => (
              <button
                key={k.tab}
                type="button"
                onClick={() => go(k.tab)}
                aria-controls={`panel-${k.tab}`}
                className={cn(
                  'flex min-h-32 flex-col gap-0.5 rounded-[calc(var(--radius)+4px)] border bg-card p-3.5 text-left transition duration-150 active:scale-[0.98]',
                  tab === k.tab && 'border-foreground ring-1 ring-foreground lg:border-border lg:ring-0',
                )}
              >
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
                  <k.icon className="size-4" aria-hidden /> {k.label}
                </span>
                <span className="mt-1.5 font-[family-name:var(--font-display)] text-[34px] leading-none font-extrabold tabular-nums">
                  {k.value}
                </span>
                <span className="text-[13px] text-muted-foreground">{k.sub}</span>
                <span className="mt-auto pt-1.5">
                  <Delta d={k.d} vs={vs} />
                </span>
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Gráfico"
            className="mt-3.5 flex overflow-x-auto rounded-xl bg-muted p-1 lg:hidden"
          >
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={tab === t.value}
                aria-controls={`panel-${t.value}`}
                onClick={() => setTab(t.value)}
                className={cn(
                  'min-h-11 flex-1 rounded-[10px] px-2 text-sm font-semibold whitespace-nowrap text-muted-foreground',
                  tab === t.value && 'bg-card text-foreground shadow-sm',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            {panel(
              'horarios',
              '¿Cuándo se llenan tus canchas?',
              <>
                <p className="mb-3 text-sm text-muted-foreground">
                  Cada cuadrito es un día y una hora. Más oscuro, más lleno.
                </p>
                <Heatmap key={`${period}-${sport}`} cells={cur.heatmap} />
                {cur.topSlots.length > 0 && (
                  <>
                    <h3 className="mt-5 text-lg font-bold">Los horarios más pedidos</h3>
                    <ol className="mt-2 flex flex-col gap-1.5">
                      {cur.topSlots.map((t, i) => (
                        <li
                          key={`${t.dayOfWeek}-${t.hour}`}
                          className="grid grid-cols-[24px_1fr_auto] items-center gap-2.5 rounded-xl bg-background px-3 py-2"
                        >
                          <span className="font-[family-name:var(--font-display)] text-lg font-extrabold text-muted-foreground">
                            {i + 1}
                          </span>
                          <span>
                            {WEEKDAY_SHORT[t.dayOfWeek]} {hourLabel(t.hour)}
                          </span>
                          <b className="tabular-nums">{formatPercent(t.occupancy)} lleno</b>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </>,
              'lg:row-span-2',
            )}
            {panel('canchas', 'Por cancha', <CourtsPanel current={cur} previous={prev} />)}
            {panel('online', 'Online contra a mano', <SourcesPanel current={cur} />, 'lg:row-span-2')}
            {panel('faltazos', 'Faltazos', <NoShowsPanel clubId={clubId} current={cur} previous={prev} vs={vs} />)}
          </div>
        </div>
      )}
    </main>
  );
}

/** Carga: la forma real de la pantalla (4 números y un gráfico). */
function StatsSkeleton() {
  return (
    <div className="mt-4" aria-busy="true">
      <span className="sr-only">Cargando…</span>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="flex min-h-32 flex-col gap-2 p-3.5">
            <SkeletonLine className="h-4" barClassName="w-3/5" />
            <SkeletonLine className="h-9" barClassName="w-2/5" />
            <SkeletonLine className="h-4" barClassName="w-4/5" />
          </Card>
        ))}
      </div>
      <Skeleton className="mt-3.5 h-12 lg:hidden" />
      <Skeleton className="mt-3.5 h-80" />
    </div>
  );
}
