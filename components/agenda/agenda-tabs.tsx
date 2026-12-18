import { press } from '@/components/ui-pasto';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

/** En el celular, arriba de la Agenda: los turnos o lo que falta cobrar, con el total siempre a la vista. */
export function AgendaTabs({
  charging,
  owed,
  onChange,
}: {
  charging: boolean;
  owed: number;
  onChange: (charging: boolean) => void;
}) {
  return (
    <div role="group" aria-label="Qué ver" className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 md:hidden">
      {[false, true].map((on) => (
        <button
          key={String(on)}
          type="button"
          aria-pressed={charging === on}
          onClick={() => onChange(on)}
          className={cn(
            'flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1.5 text-sm font-bold whitespace-nowrap',
            press,
            charging === on && 'bg-card shadow-sm',
          )}
        >
          {on ? 'Por cobrar' : 'Turnos'}
          {on && owed > 0 && (
            <span className="rounded-full bg-destructive px-2 py-0.5 text-xs text-destructive-foreground tabular-nums">
              {formatPrice(owed)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
