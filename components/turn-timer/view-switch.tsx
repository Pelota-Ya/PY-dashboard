import type { TodayView } from '@/lib/view-preference';
import { cn } from '@/lib/utils';

/** "Agenda | Canchas": cambia la vista de hoy en el momento (Configuración fija con cuál abre). */
export function ViewSwitch({ value, onChange }: { value: TodayView; onChange: (v: TodayView) => void }) {
  return (
    <div role="group" aria-label="Cómo ver hoy" className="mt-3 flex rounded-xl bg-muted p-1">
      {(
        [
          ['agenda', 'Agenda'],
          ['canchas', 'Canchas'],
        ] as const
      ).map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            'h-11 flex-1 rounded-[10px] text-sm font-bold transition-colors duration-150',
            value === v ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
