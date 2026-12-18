'use client';

import { useId, useState } from 'react';
import { MethodButtons } from '@/components/payments/method-buttons';
import { Stepper } from '@/components/payments/stepper';
import { inputClass } from '@/components/ui-pasto';
import { useTurnPayments } from '@/hooks/use-turn-payments';
import { formatPrice } from '@/lib/format';
import { afterPayment, MAX_PLAYERS, playersText } from '@/lib/payments';
import { pesosSchema } from '@/lib/schemas/price';
import type { PanelBooking, PaymentMethod } from '@/lib/types/panel';

const schema = pesosSchema('Escribí cuánto te dieron.').refine((n) => n > 0, 'El monto tiene que ser mayor a cero.');

/** Dieron otra cosa que la parte justa (pagó uno por otro, dieron de más). También, cuántos juegan. */
export function OtherAmountForm({
  clubId,
  booking: b,
  onDone,
}: {
  clubId: string;
  booking: PanelBooking;
  onDone: () => void;
}) {
  const id = useId();
  const { add, setPlayers, pending } = useTurnPayments(clubId);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(1);
  const [editing, setEditing] = useState(false);
  const [plays, setPlays] = useState(b.players);
  // Si cambió cuántos juegan o pagó otro mientras tanto.
  const n = Math.min(count, Math.max(1, b.playersLeft));
  const amount = schema.safeParse(text);
  const after = amount.success ? afterPayment(b, amount.data, n) : null;

  const pay = (method: PaymentMethod) => {
    if (!amount.success) {
      setError(amount.error.issues[0].message);
      document.getElementById(id)?.focus();
      return;
    }
    const body = { players: n, method, amount: amount.data, expectedPaid: b.paidAmount };
    add({ bookingId: b.id, body, onDone });
  };

  return (
    <div>
      <p className="text-muted-foreground">
        {b.customer?.name ?? 'Sin nombre'} · faltan {formatPrice(b.dueAmount)}
      </p>
      <label htmlFor={id} className="mt-4 mb-1.5 block font-semibold">
        ¿Cuánto te dieron?
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder="20.000"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={inputClass}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="mt-4 font-semibold">¿Por cuántos jugadores?</p>
      <p className="mb-2 text-sm text-muted-foreground">Para saber cuántos faltan</p>
      <Stepper
        value={n}
        max={Math.max(1, b.playersLeft)}
        onChange={setCount}
        disabled={pending}
        less="Un jugador menos"
        more="Un jugador más"
      >
        <b className="text-lg">{playersText(n)}</b>
      </Stepper>

      <div className="mt-4 rounded-[var(--radius)] border p-3.5">
        {editing ? (
          <>
            <Stepper
              value={plays}
              max={MAX_PLAYERS}
              onChange={setPlays}
              disabled={pending}
              less="Juega uno menos"
              more="Juega uno más"
            >
              <b className="text-lg">Juegan {plays}</b>
            </Stepper>
            <button
              type="button"
              disabled={pending}
              className="mt-2 min-h-11 w-full font-bold text-primary"
              onClick={() => {
                if (plays === b.players) setEditing(false);
                else setPlayers({ bookingId: b.id, players: plays }, { onSuccess: () => setEditing(false) });
              }}
            >
              Listo, juegan {plays}
            </button>
          </>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p>
              <b>Juegan {b.players}</b>
              <span className="block text-sm text-muted-foreground">
                {b.players === b.usualPlayers
                  ? 'Lo normal en esta cancha'
                  : `Lo normal en esta cancha es ${b.usualPlayers}`}
              </span>
            </p>
            <button
              type="button"
              className="min-h-11 px-2 font-bold text-primary"
              onClick={() => {
                setPlays(b.players);
                setEditing(true);
              }}
            >
              Cambiar
            </button>
          </div>
        )}
      </div>

      <p aria-live="polite" className="mt-3 min-h-5 text-sm">
        {after &&
          (after.due > 0
            ? `${after.left === 1 ? 'Queda' : 'Quedan'} ${formatPrice(after.due)} y ${playersText(after.left)}${after.left === 1 ? '' : `: ${formatPrice(after.each)} cada uno`}.`
            : amount.data! > b.dueAmount
              ? `Son ${formatPrice(amount.data! - b.dueAmount)} más de lo que falta. El turno queda pagado.`
              : 'El turno queda pagado.')}
      </p>
      {/* Con "cuántos juegan" a medio cambiar no se sabe qué falta. */}
      <MethodButtons disabled={pending || editing} onPay={pay} />
    </div>
  );
}
