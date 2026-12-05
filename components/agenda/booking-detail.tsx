'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Phone } from 'lucide-react';
import { useRef, useState } from 'react';
import { useReveal } from '@/hooks/use-reveal';
import { toast } from 'sonner';
import { BookingOutcomeActions } from '@/components/agenda/booking-outcome-actions';
import { NotifyCancelled } from '@/components/agenda/notify-cancelled';
import { CustomerTrustSection } from '@/components/agenda/customer-trust-section';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { SOURCE_LABEL } from '@/lib/agenda';
import { formatDayShort, formatPhone, formatPrice, formatTime, localDate } from '@/lib/format';
import { bookingsService, clubService } from '@/lib/services/panel.service';
import type { PanelBooking } from '@/lib/types/panel';
import { whatsappUrl } from '@/lib/whatsapp';

export function BookingDetail({
  clubId,
  booking: b,
  courtName,
  timezone,
  onClose,
}: {
  clubId: string;
  booking: PanelBooking;
  courtName: string;
  timezone: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { role } = useClubRole(clubId);
  const [confirming, setConfirming] = useState(false);
  // Recién cancelado o rechazado por el club: en vez de cerrar, se ofrece avisarle al jugador por WhatsApp.
  const [notify, setNotify] = useState<'cancelled' | 'rejected' | null>(null);
  const cancelBox = useReveal(confirming);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const canNotify = b.kind === 'booking' && !!b.customer;
  // El botón se deshabilita recién en el próximo render: un doble toque rápido mandaba dos pedidos (el segundo, 409).
  const busy = useRef(false);
  const cancel = useMutation({
    mutationFn: () => bookingsService.cancel(clubId, b.id),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['alerts', clubId] });
      // Con cliente, la caja "Turno cancelado" ya lo dice: sin toast repetido.
      if (canNotify) setNotify('cancelled');
      else {
        toast.success(b.kind === 'block' ? 'Horario desbloqueado' : 'Turno cancelado');
        onClose();
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const confirmCancel = () => {
    if (busy.current) return;
    busy.current = true;
    cancel.mutate();
  };

  const when = `${formatDayShort(localDate(b.startsAt, timezone))} · ${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}`;
  const waText = `Hola ${b.customer?.name.split(' ')[0] ?? ''}, te escribimos del club por tu turno del ${when}.`;

  return (
    <Sheet title={b.kind === 'block' ? 'Bloqueo' : (b.customer?.name ?? 'Turno')} onClose={onClose}>
      <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-[15px]">
        <dt className="text-muted-foreground">Cuándo</dt>
        <dd>{when}</dd>
        <dt className="text-muted-foreground">Cancha</dt>
        <dd>{courtName}</dd>
        {/* Con la caja del aviso a la vista, el estado lo dice la caja ("Reserva rechazada" no es "Cancelado"). */}
        {b.status === 'cancelled' && !notify && (
          <>
            <dt className="text-muted-foreground">Estado</dt>
            <dd className="font-semibold text-destructive">{b.kind === 'block' ? 'Desbloqueado' : 'Cancelado'}</dd>
          </>
        )}
        {b.kind === 'block' ? (
          <>
            <dt className="text-muted-foreground">Motivo</dt>
            <dd>{b.blockReason}</dd>
          </>
        ) : (
          <>
            <dt className="text-muted-foreground">Origen</dt>
            <dd>{SOURCE_LABEL[b.source]}</dd>
            <dt className="text-muted-foreground">Precio</dt>
            <dd>{b.price !== null ? formatPrice(b.price) : '—'}</dd>
            <dt className="text-muted-foreground">Código</dt>
            <dd>{b.code ?? '—'}</dd>
          </>
        )}
      </dl>

      {/* Después de cancelar, solo el WhatsApp de la caja: el genérico no dice que se canceló. */}
      {b.customer && !notify && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a
            href={`tel:${b.customer.phone}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius)] border-[1.5px] font-bold"
          >
            <Phone className="size-5" aria-hidden /> {formatPhone(b.customer.phone)}
          </a>
          <a
            href={whatsappUrl(b.customer.phone, waText) ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius)] border-[1.5px] font-bold"
          >
            <MessageCircle className="size-5" aria-hidden /> WhatsApp
          </a>
        </div>
      )}

      {notify ? (
        <NotifyCancelled
          kind={notify}
          booking={b}
          clubName={club.data?.name ?? null}
          courtName={courtName}
          timezone={timezone}
          onDone={onClose}
        />
      ) : (
        <>
          <CustomerTrustSection clubId={clubId} booking={b} role={role} />
          <BookingOutcomeActions
            clubId={clubId}
            booking={b}
            onDone={(a) => (a === 'reject' && canNotify ? setNotify('rejected') : onClose())}
          />
        </>
      )}

      {!notify &&
        b.status === 'confirmed' &&
        (confirming ? (
          <div
            ref={cancelBox.box}
            className="mt-5 scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3.5"
          >
            <p className="font-semibold">
              {b.kind === 'block'
                ? '¿Desbloquear este horario?'
                : `¿Cancelar el turno de ${b.customer?.name ?? 'este cliente'}?`}
            </p>
            <p className="text-sm text-muted-foreground">El horario queda libre para reservar online.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="md" variant="danger" disabled={cancel.isPending} onClick={confirmCancel}>
                {b.kind === 'block' ? 'Sí, desbloquear' : 'Sí, cancelar'}
              </Button>
              <Button ref={cancelBox.safe} size="md" variant="ghost" onClick={() => setConfirming(false)}>
                No, volver
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" className="mt-5 text-destructive" onClick={() => setConfirming(true)}>
            {b.kind === 'block' ? 'Desbloquear' : 'Cancelar turno'}
          </Button>
        ))}
    </Sheet>
  );
}
