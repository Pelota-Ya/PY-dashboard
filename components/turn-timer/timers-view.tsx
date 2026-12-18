'use client';

import { useKeptBooking } from '@/hooks/use-kept-booking';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookingDetail } from '@/components/agenda/booking-detail';
import { LoadError } from '@/components/agenda/load-error';
import { CourtsNowView } from '@/components/turn-timer/courts-now-view';
import { Skeleton } from '@/components/ui-pasto';
import { useDayAgenda } from '@/hooks/use-day-agenda';
import { useNow } from '@/hooks/use-now';
import { useStartTurn } from '@/hooks/use-start-turn';
import { chargeHref } from '@/lib/payments';
import { nextOnCourt } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';

/** Sección Cronómetros: el contador del turno de cada cancha, ahora. */
export function TimersView({ clubId }: { clubId: string }) {
  const { agenda, tz, loading, loadError, retry } = useDayAgenda(clubId, null, { followLastNight: true });
  // Solo el id: el turno se lee de la agenda, así el detalle muestra el estado nuevo después de cada acción.
  const [detailId, setDetailId] = useState<string | null>(null);
  const now = useNow(15_000);
  const turn = useStartTurn(clubId);
  const router = useRouter();
  const a = agenda.data;
  const detail = useKeptBooking(
    detailId,
    a?.bookings.find((b) => b.id === detailId),
  );
  const courtName = (b: PanelBooking) => a?.courts.find((c) => c.id === b.courtId)?.name ?? '';

  return (
    <main className="mx-auto max-w-5xl px-5 pt-3 md:pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16">
      <header>
        <h1 className="text-[28px] font-bold">Cronómetros</h1>
      </header>
      {loadError && <LoadError message={loadError.message} onRetry={retry} />}
      {loading && (
        <div className="mt-4">
          <p role="status" className="sr-only">
            Cargando los cronómetros…
          </p>
          <Skeleton className="h-11 w-64 rounded-full" />
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        </div>
      )}
      {a && (
        <CourtsNowView
          agenda={a}
          now={now}
          onOpen={(b) => setDetailId(b.id)}
          onStart={(b) => turn.start({ booking: b, courtName: courtName(b) })}
          onEnd={(b) =>
            turn.end({
              booking: b,
              courtName: courtName(b),
              onCharge: (ended) => router.push(chargeHref(clubId, ended.id)),
            })
          }
          disabled={turn.pending}
        />
      )}
      {detail && a && (
        <BookingDetail
          clubId={clubId}
          booking={detail}
          courtName={courtName(detail)}
          timezone={tz}
          autoStart={!!a.courts.find((c) => c.id === detail.courtId)?.autoStart}
          next={nextOnCourt(a.bookings, detail)}
          onClose={() => setDetailId(null)}
        />
      )}
    </main>
  );
}
