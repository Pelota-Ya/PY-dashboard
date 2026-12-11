'use client';

import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Phone } from 'lucide-react';
import { CustomerTrustSection } from '@/components/agenda/customer-trust-section';
import { Sheet } from '@/components/sheet';
import { Button, SkeletonLine } from '@/components/ui-pasto';
import { BOOKING_STATUS_LABEL, customerStats } from '@/lib/customers';
import { formatDayShort, formatPhone, formatTime, localDate } from '@/lib/format';
import { customersService } from '@/lib/services/panel.service';
import type { ClubRole, CustomerBooking, CustomerSummary } from '@/lib/types/panel';
import { whatsappUrl } from '@/lib/whatsapp';

const contact =
  'inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius)] border-[1.5px] font-bold transition duration-150 active:scale-[0.97]';

/** Ficha del jugador: llamar o escribirle, sus números, confianza, próximos turnos y lo último que jugó. */
export function CustomerSheet({
  clubId,
  customer,
  role,
  timezone,
  onClose,
}: {
  clubId: string;
  /** Lo que ya trae la lista: se muestra al toque mientras llega la ficha. */
  customer: CustomerSummary;
  role: ClubRole | null;
  timezone: string;
  onClose: () => void;
}) {
  const detail = useQuery({
    queryKey: ['customer', clubId, customer.id],
    queryFn: () => customersService.detail(clubId, customer.id),
  });
  const c = detail.data ?? customer;
  const when = (b: CustomerBooking) =>
    `${formatDayShort(localDate(b.startsAt, timezone))} · ${formatTime(b.startsAt, timezone)} · ${b.courtName}`;

  return (
    <Sheet title={c.name} onClose={onClose}>
      <p className="text-sm text-muted-foreground">{customerStats(c)}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href={`tel:${c.phone}`} className={contact}>
          <Phone className="size-5" aria-hidden /> {formatPhone(c.phone)}
        </a>
        <a href={whatsappUrl(c.phone, '') ?? undefined} target="_blank" rel="noreferrer" className={contact}>
          <MessageCircle className="size-5" aria-hidden /> WhatsApp
        </a>
      </div>

      <CustomerTrustSection clubId={clubId} customer={c} role={role} />

      {detail.isLoading && (
        <div className="mt-5 flex flex-col gap-2" aria-busy="true">
          <span className="sr-only">Cargando sus turnos…</span>
          <SkeletonLine className="h-5" barClassName="w-1/3" />
          <SkeletonLine className="h-4" barClassName="w-2/3" />
          <SkeletonLine className="h-4" barClassName="w-1/2" />
        </div>
      )}
      {detail.error && (
        <div role="alert" className="mt-5 flex flex-col gap-2">
          <p>{detail.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void detail.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {detail.data && (
        <>
          <h3 className="mt-5 font-semibold">Próximos turnos</h3>
          {detail.data.upcomingBookings.length ? (
            <ul className="mt-1 flex flex-col divide-y text-sm tabular-nums">
              {detail.data.upcomingBookings.map((b) => (
                <li key={b.id} className="flex justify-between gap-3 py-2">
                  <span>{when(b)}</span>
                  {b.status === 'pending_approval' && (
                    <span className="shrink-0 font-semibold text-warning-foreground">Por aprobar</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">No tiene turnos por jugar.</p>
          )}
          <h3 className="mt-5 font-semibold">Últimos turnos</h3>
          {detail.data.history.length ? (
            <ul className="mt-1 flex flex-col divide-y text-sm tabular-nums">
              {detail.data.history.map((b) => (
                <li key={b.id} className="flex justify-between gap-3 py-2">
                  <span>{when(b)}</span>
                  <span
                    className={
                      b.status === 'no_show'
                        ? 'shrink-0 font-semibold text-destructive'
                        : 'shrink-0 text-muted-foreground'
                    }
                  >
                    {BOOKING_STATUS_LABEL[b.status]}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {/* Los jugados de una cancha borrada cuentan arriba, pero ya no hay turno para listar. */}
              {c.played ? 'No hay turnos para mostrar.' : 'Todavía no jugó en el club.'}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
