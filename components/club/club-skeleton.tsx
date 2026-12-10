import { Card, Skeleton, SkeletonLine } from '@/components/ui-pasto';

/** Las canchas con sus franjas de precio, mientras cargan. */
export function CourtsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        Cargando canchas…
      </p>
      {[0, 1].map((i) => (
        <Card key={i} className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <SkeletonLine className="h-7 w-32" />
              <SkeletonLine className="w-52 max-w-full" />
            </div>
            <Skeleton className="h-11 w-24 shrink-0 rounded-[var(--radius)]" />
          </div>
          <ul className="mt-2 flex flex-col divide-y">
            {[0, 1, 2].map((j) => (
              <li key={j} className="flex justify-between gap-3 py-1.5">
                <SkeletonLine className="w-36" />
                <SkeletonLine className="w-16" />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

/** El link del club para WhatsApp y la política de cancelación, mientras carga. */
export function ClubLinkSkeleton() {
  return (
    <Card className="mt-3 p-4">
      <SkeletonLine className="w-28" />
      <SkeletonLine className="h-6 w-56 max-w-full" />
      <SkeletonLine className="mt-2 w-60 max-w-full" />
    </Card>
  );
}

/** Las reservas por la web (quién elige cancha, topes por número, avisos), mientras cargan. */
export function WebBookingsSkeleton() {
  return (
    // Copia el formulario del dueño (el más alto): los renglones de más se ocultan donde el texto real entra en menos.
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <Skeleton className="mt-1 size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <SkeletonLine className="h-6 w-3/4" />
          <SkeletonLine className="hidden h-6 w-1/3 max-[359px]:flex" />
          <SkeletonLine className="w-full" />
          <SkeletonLine className="w-full" />
          <SkeletonLine className="w-2/3 sm:hidden" />
          <SkeletonLine className="hidden w-1/2 max-[359px]:flex" />
        </div>
      </div>
      <div>
        <SkeletonLine className="mb-1 h-6 w-2/3" />
        <SkeletonLine className="mb-1 hidden h-6 w-1/4 max-[359px]:flex" />
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <SkeletonLine className="h-6 w-32" />
                <SkeletonLine className="w-44 max-w-full" />
              </div>
              <Skeleton className="h-12 w-20 shrink-0 rounded-[var(--radius)]" />
            </div>
          ))}
          <div>
            <SkeletonLine className="w-full" />
            <SkeletonLine className="w-full lg:hidden" />
            <SkeletonLine className="w-1/2 sm:hidden" />
          </div>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Skeleton className="mt-1 size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <SkeletonLine className="h-6 w-3/4" />
          <SkeletonLine className="h-6 w-1/3 sm:hidden" />
          <SkeletonLine className="w-full" />
          <SkeletonLine className="w-full lg:hidden" />
          <SkeletonLine className="w-1/2 sm:hidden" />
        </div>
      </div>
      <div>
        <SkeletonLine className="mb-1 h-6 w-1/2" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full rounded-[var(--radius)]" />
          <Skeleton className="h-12 w-3/4 rounded-[var(--radius)] lg:hidden" />
          <SkeletonLine className="h-6 w-1/3 sm:hidden" />
        </div>
      </div>
      <Skeleton className="h-[54px] w-full rounded-[var(--radius)]" />
    </Card>
  );
}
