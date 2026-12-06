import { AlertTriangle } from 'lucide-react';
import { SlideToStart } from '@/components/turn-timer/slide-to-start';
import { formatTime } from '@/lib/format';
import type { TurnState } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Minutos del contador: "37 min", "+4 min". */
export function turnMinutes(s: Exclude<TurnState, { kind: 'waiting' }>) {
  return s.kind === 'over' ? `+${s.over} min` : `${s.left} min`;
}

const BAR = { playing: 'bg-primary', soon: 'bg-warning', over: 'bg-destructive' } as const;
const TEXT = { playing: 'text-foreground', soon: 'text-warning-foreground', over: 'text-destructive' } as const;

/** Debajo de la tarjeta del turno en la agenda de hoy: "Deslizá: empezaron" o el contador con su barra. */
export function TurnRow({
  booking: b,
  state,
  next,
  occupiedUntil,
  timezone,
  onStart,
  disabled,
}: {
  booking: PanelBooking;
  state: TurnState | null;
  next: PanelBooking | null;
  occupiedUntil: Date | null;
  timezone: string;
  onStart: () => void;
  disabled: boolean;
}) {
  const occupied = occupiedUntil && (
    <p className="mt-1.5 flex items-center gap-1 text-[13px] text-warning-foreground">
      <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> Cancha ocupada hasta{' '}
      {formatTime(occupiedUntil.toISOString(), timezone)}
    </p>
  );
  if (!state) return occupied || null;
  if (state.kind === 'waiting') {
    return (
      <>
        {occupied}
        <SlideToStart onStart={onStart} disabled={disabled} />
      </>
    );
  }
  return (
    // role=timer ya es aria-live="off": el lector no anuncia cada minuto.
    <div className="mt-1.5" role="timer" aria-live="off">
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            'shrink-0 font-[family-name:var(--font-display)] text-2xl font-extrabold whitespace-nowrap tabular-nums',
            TEXT[state.kind],
          )}
        >
          {turnMinutes(state)}
        </span>
        <span className="min-w-0 text-right text-[13px] text-muted-foreground">
          empezó {formatTime(b.startedAt!, timezone)} · {state.kind === 'over' ? 'terminó' : 'termina'}{' '}
          {formatTime(state.endsAt.toISOString(), timezone)}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <i className={cn('block h-full rounded-full', BAR[state.kind])} style={{ width: `${state.progress * 100}%` }} />
      </div>
      {state.overlap > 0 && next && (
        <p className="mt-1.5 flex items-center gap-1 text-[13px] text-warning-foreground">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> Se pisa {state.overlap} min con{' '}
          {next.kind === 'block' ? 'un bloqueo' : (next.customer?.name ?? 'el siguiente')} (
          {formatTime(next.startsAt, timezone)})
        </p>
      )}
    </div>
  );
}
