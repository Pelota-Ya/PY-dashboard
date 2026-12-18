'use client';

import { LoadError } from '@/components/agenda/load-error';
import { PendingPaymentsList } from '@/components/payments/pending-payments';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/ui-pasto';
import { usePendingPayments } from '@/hooks/use-turn-payments';
import { INACTIVE_COURT } from '@/lib/agenda';
import { formatPrice } from '@/lib/format';
import { pendingText } from '@/lib/payments';
import type { Agenda } from '@/lib/types/panel';

/** "Por cobrar": en el celular ocupa la pantalla de la Agenda; en la compu, una ventana sobre la grilla. */
export function PendingPanel({
  clubId,
  agenda,
  timezone,
  desktop,
  initialId,
  onClose,
}: {
  clubId: string;
  agenda: Agenda | undefined;
  timezone: string;
  desktop: boolean;
  /** El turno que se abre, si vino elegido. */
  initialId: string | null;
  onClose: () => void;
}) {
  const { data, error, refetch } = usePendingPayments(clubId);
  const body = (
    <>
      {error && <LoadError message={error.message} onRetry={() => void refetch()} />}
      {data && agenda ? (
        <PendingPaymentsList
          clubId={clubId}
          data={data}
          courtName={(id) => agenda.courts.find((c) => c.id === id)?.name ?? INACTIVE_COURT}
          timezone={timezone}
          desktop={desktop}
          initialId={initialId}
        />
      ) : (
        !error && (
          <div role="status" className="grid gap-2">
            <span className="sr-only">Cargando lo que falta cobrar…</span>
            <Skeleton className="h-48 rounded-[var(--radius)]" />
            <Skeleton className="h-14 rounded-[var(--radius)]" />
            <Skeleton className="h-14 rounded-[var(--radius)]" />
          </div>
        )
      )}
    </>
  );
  if (!desktop) return <div className="mt-4">{body}</div>;
  return (
    <Sheet wide title={data?.total ? `Por cobrar: ${formatPrice(data.total)}` : 'Por cobrar'} onClose={onClose}>
      {!!data?.count && <p className="mb-4 text-muted-foreground">{pendingText(data)}</p>}
      {body}
    </Sheet>
  );
}
