'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, MessageCircle, Phone, Repeat } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useReveal } from '@/hooks/use-reveal';
import { toast } from 'sonner';
import { BookingOutcomeActions } from '@/components/agenda/booking-outcome-actions';
import { NotifyCancelled } from '@/components/agenda/notify-cancelled';
import { CustomerTrustSection } from '@/components/agenda/customer-trust-section';
import { MoveBookingSheet } from '@/components/agenda/move-booking-sheet';
import { MoveDateSheet } from '@/components/recurring/move-date-sheet';
import { PaymentSection } from '@/components/payments/payment-section';
import { Sheet } from '@/components/sheet';
import { UnblockGroup } from '@/components/agenda/unblock-group';
import { TurnSection } from '@/components/turn-timer/turn-section';
import { Button } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { SOURCE_LABEL } from '@/lib/agenda';
import { cancelledBy, isMovableBooking, movedBy } from '@/lib/booking-move';
import { formatDayShort, formatPhone, formatPrice, formatTime, localDate } from '@/lib/format';
import { type MoveTarget, moveTargetOfBooking } from '@/lib/recurring-move';
import { bookingsService, clubService } from '@/lib/services/panel.service';
import type { PanelBooking } from '@/lib/types/panel';
import { whatsappUrl } from '@/lib/whatsapp';

export function BookingDetail({
  clubId,
  booking: b,
  courtName,
  timezone,
  autoStart,
  next,
  onClose,
}: {
  clubId: string;
  booking: PanelBooking;
  courtName: string;
  timezone: string;
  /** La cancha arranca los cronómetros sola. */
  autoStart: boolean;
  /** El turno que sigue en la cancha, para avisar si se pisan. */
  next: PanelBooking | null;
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
  const cancel = useMutation({
    mutationFn: () => bookingsService.cancel(clubId, b.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      // Un bloqueo cambia qué fechas de un turno fijo se pueden agendar.
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
      void qc.invalidateQueries({ queryKey: ['alerts', clubId] });
      toast.success(b.kind === 'block' ? 'Horario desbloqueado' : 'Turno cancelado');
      if (canNotify) setNotify('cancelled');
      else onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Una fecha de un turno fijo: se puede cambiar sin tocar las demás.
  const [moving, setMoving] = useState<MoveTarget | null>(null);
  // Un turno suelto: se le cambia el día, la hora o la cancha sin cancelarlo.
  const [editing, setEditing] = useState(false);
  const movable = moveTargetOfBooking(b, new Date());
  if (moving) return <MoveDateSheet clubId={clubId} target={moving} onClose={onClose} />;
  if (editing && b.customer)
    return (
      <MoveBookingSheet
        clubId={clubId}
        booking={{ ...b, customer: b.customer }}
        timezone={timezone}
        onClose={onClose}
      />
    );

  const when = `${formatDayShort(localDate(b.startsAt, timezone))} · ${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}`;
  const waText = `Hola ${b.customer?.name.split(' ')[0] ?? ''}, te escribimos del club por tu turno del ${when}.`;

  return (
    <Sheet title={b.kind === 'block' ? 'Bloqueo' : (b.customer?.name ?? 'Turno')} onClose={onClose}>
      <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-[15px]">
        <dt className="text-muted-foreground">Cuándo</dt>
        <dd>{when}</dd>
        <dt className="text-muted-foreground">Cancha</dt>
        <dd>{courtName}</dd>
        {b.status === 'cancelled' && (
          <>
            <dt className="text-muted-foreground">Estado</dt>
            <dd className="font-semibold text-destructive">{b.kind === 'block' ? 'Desbloqueado' : 'Cancelado'}</dd>
            {b.cancellation && (
              <>
                <dt className="text-muted-foreground">Por</dt>
                <dd>{cancelledBy(b.cancellation, timezone, new Date())}</dd>
              </>
            )}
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
            <dd>
              {SOURCE_LABEL[b.source]}
              {b.moved && ' · cambiado solo este día'}
            </dd>
            {b.lastMove && (
              <>
                <dt className="text-muted-foreground">Cambiado</dt>
                <dd>{movedBy(b.lastMove, timezone, new Date())}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Precio</dt>
            <dd>{b.price !== null ? formatPrice(b.price) : '—'}</dd>
            <dt className="text-muted-foreground">Código</dt>
            <dd>{b.code ?? '—'}</dd>
          </>
        )}
      </dl>

      {b.recurringRequest === 'pending' && (
        <p role="status" className="mt-4 flex gap-2 rounded-[var(--radius)] border bg-secondary p-3.5 text-sm">
          <Repeat className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex flex-col">
            Pidió este horario todas las semanas.
            <Link
              href={`/${clubId}/turnos-fijos`}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2"
            >
              Responder en Turnos fijos
            </Link>
          </span>
        </p>
      )}

      {b.customer && (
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
          clubName={club.data?.name ?? 'el club'}
          clubSlug={club.data?.slug}
          courtName={courtName}
          timezone={timezone}
          onDone={onClose}
        />
      ) : (
        <>
          <TurnSection
            clubId={clubId}
            booking={b}
            courtName={courtName}
            timezone={timezone}
            autoStart={autoStart}
            next={next}
          />
          <PaymentSection clubId={clubId} booking={b} timezone={timezone} />
          {b.kind === 'booking' && b.customer?.tier && (
            <CustomerTrustSection
              clubId={clubId}
              customer={{ ...b.customer, tier: b.customer.tier }}
              submittedName={b.nameMismatch ? b.submittedName : null}
              role={role}
            />
          )}
          <BookingOutcomeActions
            clubId={clubId}
            booking={b}
            onDone={(a) => (a === 'reject' && canNotify ? setNotify('rejected') : onClose())}
          />
        </>
      )}

      {!notify && movable && !confirming && (
        <Button variant="ghost" className="mt-5" onClick={() => setMoving(movable)}>
          <CalendarClock aria-hidden /> Cambiar solo esta fecha
        </Button>
      )}
      {!notify && !confirming && isMovableBooking(b, new Date()) && (
        <Button variant="ghost" className="mt-5" onClick={() => setEditing(true)}>
          <CalendarClock aria-hidden /> Cambiar día, hora o cancha
        </Button>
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
              <Button size="md" variant="danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                {cancel.isPending
                  ? b.kind === 'block'
                    ? 'Desbloqueando…'
                    : 'Cancelando…'
                  : b.kind === 'block'
                    ? 'Sí, desbloquear'
                    : 'Sí, cancelar'}
              </Button>
              <Button ref={cancelBox.safe} size="md" variant="ghost" onClick={() => setConfirming(false)}>
                No, volver
              </Button>
            </div>
            {b.kind === 'block' && b.blockGroupId && (
              <UnblockGroup clubId={clubId} groupId={b.blockGroupId} onDone={onClose} />
            )}
          </div>
        ) : (
          <Button variant="ghost" className="mt-5 text-destructive" onClick={() => setConfirming(true)}>
            {b.kind === 'block' ? 'Desbloquear' : 'Cancelar turno'}
          </Button>
        ))}
    </Sheet>
  );
}
