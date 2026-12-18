'use client';

import { Check } from 'lucide-react';
import { useState } from 'react';
import { MethodButtons } from '@/components/payments/method-buttons';
import { Stepper } from '@/components/payments/stepper';
import { press } from '@/components/ui-pasto';
import { useTurnPayments } from '@/hooks/use-turn-payments';
import { formatPrice } from '@/lib/format';
import { playersText } from '@/lib/payments';
import type { PanelBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Con más (fútbol 11) las fichas ocupan demasiado: va el contador. */
const MAX_CHIPS = 14;

/**
 * Cuántos pagan ahora y con qué. Arranca en todos los que faltan: si pagan todos, es un toque.
 * Usar con `key` de lo que falta, así vuelve a arrancar en todos cuando cambia.
 */
export function ChargeBox({
  clubId,
  booking: b,
  chips,
  onOther,
}: {
  clubId: string;
  booking: PanelBooking;
  /** En la compu: una ficha por jugador en vez del contador. */
  chips?: boolean;
  onOther: () => void;
}) {
  const [n, setN] = useState(b.playersLeft);
  const { add, pending } = useTurnPayments(clubId);
  const who = b.paidPlayers === 0 ? `Pagaron ${n} de ${b.players}` : `Pagan ${n} de los ${b.playersLeft} que faltan`;
  const amount = formatPrice(b.playerAmounts[n - 1] ?? b.dueAmount);
  return (
    <div>
      {chips && b.playersLeft <= MAX_CHIPS ? (
        <>
          <div role="group" aria-label="¿Cuántos pagan?" className="flex flex-wrap gap-2">
            {Array.from({ length: b.playersLeft }, (_, i) => i + 1).map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === n}
                aria-label={playersText(i)}
                onClick={() => setN(i)}
                className={cn(
                  'grid size-11 place-items-center rounded-full border-[1.5px] font-bold tabular-nums',
                  press,
                  i <= n ? 'border-primary bg-secondary text-primary' : 'bg-card text-foreground',
                )}
              >
                {i <= n ? <Check className="size-5" aria-hidden /> : i}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-3 flex items-baseline justify-between gap-3 tabular-nums">
            <span className="font-semibold">{who}</span>
            <b className="font-[family-name:var(--font-display)] text-[30px] leading-none">{amount}</b>
          </p>
        </>
      ) : (
        <Stepper
          value={n}
          max={b.playersLeft}
          onChange={setN}
          disabled={pending}
          less="Un jugador menos"
          more="Un jugador más"
        >
          <span className="block text-[15px] font-semibold">{who}</span>
          <b className="block font-[family-name:var(--font-display)] text-2xl leading-tight">{amount}</b>
        </Stepper>
      )}
      <MethodButtons
        disabled={pending}
        onPay={(method) => add({ bookingId: b.id, body: { players: n, method, expectedPaid: b.paidAmount } })}
      />
      <button
        type="button"
        onClick={onOther}
        className="mt-1 min-h-11 w-full text-sm font-semibold text-primary underline underline-offset-2"
      >
        Anotar otro monto
      </button>
    </div>
  );
}
