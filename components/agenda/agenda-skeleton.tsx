import { ClubSwitch } from '@/components/layout/club-switch';
import { Card, Skeleton, SkeletonLine } from '@/components/ui-pasto';

/** Una hora de la agenda: el rótulo a la izquierda y un turno (o la fila de libres) a la derecha. */
function HourRow({ free }: { free: boolean }) {
  return (
    <div className="contents">
      <SkeletonLine className="mt-3 h-[22px] w-10" />
      <div className="flex min-w-0 flex-col gap-2 py-1.5">
        {free ? (
          <div className="flex items-center gap-1.5 rounded-[var(--radius)] border-[1.5px] border-dashed border-slot-free-border px-2.5 py-2">
            <SkeletonLine className="mr-1 w-9" />
            <Skeleton className="h-11 w-20 rounded-full" />
            <Skeleton className="h-11 w-20 rounded-full" />
          </div>
        ) : (
          <div className="rounded-[var(--radius)] border border-l-[5px] bg-card px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <SkeletonLine className="h-6 w-36" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <SkeletonLine className="w-48 max-w-full" />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * La agenda del día mientras carga: el resumen, las canchas y las horas con la misma forma que la agenda real.
 * `live`: es hoy, y arriba va el selector Agenda | Canchas.
 */
export function AgendaSkeleton({ live }: { live: boolean }) {
  return (
    <div>
      <p role="status" className="sr-only">
        Cargando la agenda…
      </p>
      {live && <Skeleton className="mt-3 h-[52px] rounded-xl" />}
      <div className="mt-4 grid grid-cols-[1fr_1fr_1.5fr] gap-2">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="min-w-0 px-3 py-2.5">
            <SkeletonLine className="h-7 w-10 sm:h-8" />
            <SkeletonLine className="w-14" />
          </Card>
        ))}
      </div>
      <div className="mt-3 flex gap-2 overflow-hidden pb-1">
        {['w-20', 'w-24', 'w-24', 'w-24'].map((w, i) => (
          <Skeleton key={i} className={`h-11 shrink-0 rounded-full ${w}`} />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3">
        {[false, true, false, false, true, false].map((free, i) => (
          <HourRow key={i} free={free} />
        ))}
      </div>
    </div>
  );
}

/** La pantalla Agenda entera (encabezado incluido), para antes de que exista la pantalla real. */
export function AgendaPageSkeleton() {
  return (
    <main className="mx-auto max-w-5xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <ClubSwitch className="text-[13px] text-muted-foreground" />
          <SkeletonLine className="h-[42px] w-40" barClassName="h-3/5" />
        </div>
        <div className="flex shrink-0 gap-1.5 sm:gap-2">
          <Skeleton className="size-11 rounded-xl" />
          <Skeleton className="size-11 rounded-xl" />
        </div>
      </header>
      <AgendaSkeleton live />
    </main>
  );
}
