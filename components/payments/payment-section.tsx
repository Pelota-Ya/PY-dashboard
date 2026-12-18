'use client';

import { useState } from 'react';
import { ChargeBox } from '@/components/payments/charge-box';
import { OtherAmountForm } from '@/components/payments/other-amount-form';
import { Button } from '@/components/ui-pasto';
import { useNow } from '@/hooks/use-now';
import { useReveal } from '@/hooks/use-reveal';
import { useTurnPayments } from '@/hooks/use-turn-payments';
import { formatDayShort, formatPrice, formatTime, localDate } from '@/lib/format';
import { METHOD_LABEL, paidText, playersText } from '@/lib/payments';
import type { PanelBooking, TurnPayment } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** El cobro en el detalle del turno: cuánto pagaron, cobrar lo que falta y el historial, con "Anular". */
export function PaymentSection({
  clubId,
  booking: b,
  timezone,
}: {
  clubId: string;
  booking: PanelBooking;
  timezone: string;
}) {
  const now = useNow(15_000);
  const [mode, setMode] = useState<'idle' | 'charge' | 'other'>('idle');
  const [annulId, setAnnulId] = useState<string | null>(null);
  // Cancelado o "no vino": ya no se cobra, pero la plata anotada se sigue viendo y se puede anular.
  const chargeable = !!b.paymentStatus;
  if (!chargeable && b.payments.length === 0) return null;
  // Antes de empezar no se reclama, salvo que ya hayan pagado algo.
  if (Date.parse(b.startsAt) > now.getTime() && b.payments.length === 0) return null;
  const paid = b.paymentStatus === 'paid';
  const canCharge = chargeable && !paid;

  return (
    <section aria-label="Cobro" className="mt-5 rounded-[var(--radius)] border p-3.5">
      {chargeable ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="tabular-nums">{paidText(b)}</b>
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-sm font-bold tabular-nums',
                paid ? 'bg-secondary text-primary' : 'border border-destructive/40 bg-card text-destructive',
              )}
            >
              {paid ? 'Pagado' : `Faltan ${formatPrice(b.dueAmount)}`}
            </span>
          </div>
          <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(b.paidAmount / (b.paidAmount + b.dueAmount)) * 100}%` }}
            />
          </div>
        </>
      ) : (
        <b>Pagos anotados</b>
      )}

      {b.payments.length > 0 && (
        <ul aria-label="Pagos" className="mt-2 divide-y">
          {b.payments.map((p) => (
            <PaymentRow
              key={p.id}
              clubId={clubId}
              booking={b}
              payment={p}
              timezone={timezone}
              confirming={annulId === p.id}
              onConfirming={(open) => setAnnulId(open ? p.id : null)}
            />
          ))}
        </ul>
      )}

      {canCharge && mode === 'idle' && (
        <Button className="mt-3" onClick={() => setMode('charge')}>
          Cobrar lo que falta
        </Button>
      )}
      {canCharge && mode === 'charge' && (
        <div className="mt-4">
          <ChargeBox
            key={`${b.playersLeft}-${b.dueAmount}`}
            clubId={clubId}
            booking={b}
            onOther={() => setMode('other')}
          />
        </div>
      )}
      {canCharge && mode === 'other' && (
        <div className="mt-4">
          <h3 className="text-lg font-bold">Anotar otro monto</h3>
          <OtherAmountForm clubId={clubId} booking={b} onDone={() => setMode('idle')} />
          <Button variant="ghost" size="md" className="mt-2 w-full" onClick={() => setMode('charge')}>
            Volver
          </Button>
        </div>
      )}
    </section>
  );
}

function PaymentRow({
  clubId,
  booking: b,
  payment: p,
  timezone,
  confirming,
  onConfirming,
}: {
  clubId: string;
  booking: PanelBooking;
  payment: TurnPayment;
  timezone: string;
  confirming: boolean;
  onConfirming: (open: boolean) => void;
}) {
  const { annul, pending } = useTurnPayments(clubId);
  const reveal = useReveal(confirming);
  const day = localDate(p.at, timezone);
  const sameDay = day === localDate(b.startsAt, timezone);
  const dueAfter = Math.max(0, (b.price ?? 0) - (b.paidAmount - p.amount));
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 tabular-nums">
          <p className={cn('font-semibold', p.voided && 'text-muted-foreground line-through')}>
            {formatPrice(p.amount)} · {METHOD_LABEL[p.method]}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {playersText(p.players)} · {!sameDay && `${formatDayShort(day)} `}
            {formatTime(p.at, timezone)}
            {p.byName && ` · lo anotó ${p.byName}`}
          </p>
          {p.voided && (
            <p className="text-[13px] font-semibold">Anulado{p.voided.byName && ` por ${p.voided.byName}`}</p>
          )}
        </div>
        {!p.voided && !confirming && (
          <button
            type="button"
            aria-label={`Anular el pago de ${formatPrice(p.amount)}`}
            onClick={() => onConfirming(true)}
            className="min-h-11 shrink-0 px-2 text-sm font-bold text-destructive"
          >
            Anular
          </button>
        )}
      </div>
      {confirming && !p.voided && (
        <div ref={reveal.box} className="mt-2 scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3.5">
          <p className="font-bold">
            ¿Anular {formatPrice(p.amount)} {p.method === 'cash' ? 'en efectivo' : 'por transferencia'}?
          </p>
          <p className="mt-1 text-sm">
            {b.paymentStatus &&
              (dueAfter > 0 ? `El turno pasa a deber ${formatPrice(dueAfter)}. ` : 'El turno sigue pagado. ')}
            El pago queda tachado en el historial.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant="danger"
              size="md"
              disabled={pending}
              onClick={() => annul({ bookingId: b.id, paymentId: p.id }, { onSuccess: () => onConfirming(false) })}
            >
              {pending ? 'Anulando…' : 'Sí, anular'}
            </Button>
            <Button ref={reveal.safe} variant="ghost" size="md" disabled={pending} onClick={() => onConfirming(false)}>
              No, volver
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
