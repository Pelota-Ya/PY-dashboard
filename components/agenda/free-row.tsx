import { Plus } from 'lucide-react';
import { press } from '@/components/ui-pasto';
import type { AgendaEntry } from '@/lib/agenda';
import { formatTime } from '@/lib/format';
import { shortCourtName } from '@/lib/agenda';

type Free = Extract<AgendaEntry, { type: 'free' }>;

/** Todos los huecos libres de una hora en un solo renglón: las reservas no quedan enterradas entre "Libre". */
export function FreeRow({ frees, timezone, onPick }: { frees: Free[]; timezone: string; onPick: (f: Free) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius)] border-[1.5px] border-dashed border-slot-free-border px-2.5 py-2">
      <span className="mr-1 text-[13px] font-semibold text-muted-foreground">Libre</span>
      {frees.map((f) => (
        <button
          key={`${f.courtId}-${f.startsAt}`}
          type="button"
          onClick={() => onPick(f)}
          aria-label={`Cargar turno en ${f.courtName} a las ${formatTime(f.startsAt, timezone)}`}
          className={`inline-flex h-11 items-center gap-1 rounded-full bg-secondary px-3 text-sm font-bold text-secondary-foreground ${press}`}
        >
          <Plus className="size-3.5" aria-hidden />
          {shortCourtName(f.courtName)}
          {!formatTime(f.startsAt, timezone).endsWith(':00') && (
            <span className="text-xs font-semibold">{formatTime(f.startsAt, timezone)}</span>
          )}
        </button>
      ))}
    </div>
  );
}
