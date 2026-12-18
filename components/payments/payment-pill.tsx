import { Banknote, Check, Hourglass } from 'lucide-react';
import type { PaymentMark } from '@/lib/payments';
import { cn } from '@/lib/utils';

const TONE = {
  paid: { Icon: Check, className: 'bg-secondary text-primary' },
  partial: { Icon: Hourglass, className: 'bg-warning/20 text-warning-foreground' },
  // Fondo blanco, como "Cancelado": el rojo sobre rojo al 10 % no llega a 4,5:1.
  unpaid: { Icon: Banknote, className: 'border border-destructive/40 bg-card text-destructive' },
};

/** Cómo viene el cobro de un turno terminado. `short`: para el bloque de la grilla, sin ícono para que entre el monto. */
export function PaymentPill({ mark, short }: { mark: PaymentMark; short?: boolean }) {
  const { Icon, className } = TONE[mark.tone];
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-1 rounded-full font-bold tabular-nums',
        short ? 'px-1.5 text-[11px] leading-4' : 'px-2 py-0.5 text-xs',
        className,
      )}
    >
      {!short && <Icon className="size-3 shrink-0" aria-hidden />}
      <span className="truncate">{short ? mark.short : mark.long}</span>
    </span>
  );
}
