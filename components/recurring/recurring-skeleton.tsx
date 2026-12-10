import { ClubSwitch } from '@/components/layout/club-switch';
import { Skeleton, SkeletonLine } from '@/components/ui-pasto';

/** Un turno fijo de la Lista: hora y cancha, nombre, estado de la fecha y botones. */
function RowSkeleton() {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <SkeletonLine className="w-40" />
          <SkeletonLine className="h-7 w-36" />
        </div>
        <Skeleton className="size-11 shrink-0 rounded-xl" />
      </div>
      <div className="mt-0.5 flex items-center gap-2">
        <Skeleton className="size-5 shrink-0 rounded-full" />
        <SkeletonLine className="w-24" />
      </div>
      <div className="mt-2 flex gap-2">
        <Skeleton className="h-11 w-24 rounded-[var(--radius)]" />
        <Skeleton className="ml-auto h-11 w-36 rounded-[var(--radius)]" />
      </div>
    </li>
  );
}

/** Turnos fijos mientras cargan: el selector de vista y el día de la Lista, con la forma real. */
export function RecurringSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Cargando turnos fijos…
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:flex">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11 rounded-full sm:w-28" />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <SkeletonLine className="h-7 w-48" />
        <div className="flex shrink-0 gap-1.5 sm:gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="size-11 rounded-xl" />
          ))}
        </div>
      </div>
      <ul className="mt-2 flex flex-col divide-y border-t">
        {[0, 1, 2].map((i) => (
          <RowSkeleton key={i} />
        ))}
      </ul>
    </div>
  );
}

/** La pantalla Turnos fijos entera (encabezado incluido), para antes de que exista la pantalla real. */
export function RecurringPageSkeleton() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-16">
      <ClubSwitch className="text-[13px] text-muted-foreground md:hidden" />
      <h1 className="text-[28px] font-bold">Turnos fijos</h1>
      <p className="text-sm text-muted-foreground">Se agendan solos las próximas 4 semanas.</p>
      <RecurringSkeleton />
    </main>
  );
}
