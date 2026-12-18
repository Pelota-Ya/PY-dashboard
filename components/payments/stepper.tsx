import { Minus, Plus } from 'lucide-react';
import { press } from '@/components/ui-pasto';
import { cn } from '@/lib/utils';

const BUTTON = cn(
  'grid size-12 shrink-0 place-items-center rounded-[var(--radius)] border-[1.5px] bg-card disabled:opacity-40',
  press,
);

/** Contador − / +. El centro se anuncia al cambiar. */
export function Stepper({
  value,
  min = 1,
  max,
  onChange,
  less,
  more,
  disabled,
  children,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (n: number) => void;
  /** Qué hace cada botón, para el lector de pantalla. */
  less: string;
  more: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={less}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className={BUTTON}
      >
        <Minus className="size-5" aria-hidden />
      </button>
      <div aria-live="polite" className="min-w-0 flex-1 text-center tabular-nums">
        {children}
      </div>
      <button
        type="button"
        aria-label={more}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className={BUTTON}
      >
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  );
}
