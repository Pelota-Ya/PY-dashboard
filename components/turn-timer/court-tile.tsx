import { AlertTriangle, Check, Play } from 'lucide-react';
import { Ring } from '@/components/turn-timer/ring';
import { Button } from '@/components/ui-pasto';
import { formatTime } from '@/lib/format';
import type { CourtNow, TurnState } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

const STATE = {
  over: {
    label: 'Pasado',
    chip: 'bg-destructive text-destructive-foreground',
    tile: 'border-destructive ring-3 ring-destructive/15',
    ring: 'text-destructive',
  },
  soon: { label: 'Termina', chip: 'bg-warning text-warning-ink', tile: 'border-warning', ring: 'text-warning' },
  playing: { label: 'En juego', chip: 'bg-secondary text-primary', tile: '', ring: 'text-primary' },
  waiting: { label: 'Por empezar', chip: 'bg-muted text-muted-foreground', tile: '', ring: 'text-muted-foreground' },
  // Pasó la hora y nadie marcó "Empezó": no llegaron o se olvidaron de marcarlo.
  late: { label: 'Atrasado', chip: 'bg-warning text-warning-ink', tile: 'border-warning', ring: 'text-warning' },
} as const;

const lookOf = (s: TurnState) => (s.kind === 'waiting' && s.late > 0 ? STATE.late : STATE[s.kind]);

const who = (b: PanelBooking | null) =>
  b ? (b.kind === 'block' ? `Bloqueo · ${b.blockReason}` : (b.customer?.name ?? 'Sin nombre')) : '';

/** Una cancha en Cronómetros: estado escrito, anillo con los minutos, "Empezó" y lo que sigue. */
export function CourtTile({
  row,
  timezone,
  onOpen,
  onStart,
  onEnd,
  disabled,
}: {
  row: CourtNow;
  timezone: string;
  onOpen: (b: PanelBooking) => void;
  onStart: (b: PanelBooking) => void;
  onEnd: (b: PanelBooking) => void;
  disabled: boolean;
}) {
  const { court, current, next } = row;
  const s = current?.state;
  const look = s ? lookOf(s) : null;
  const firstName = (b: PanelBooking) => who(b).split(' ')[0];

  return (
    <div className={cn('flex flex-col gap-1.5 rounded-2xl border-[1.5px] bg-card p-2.5', look?.tile)}>
      <button
        type="button"
        disabled={!current}
        onClick={() => current && onOpen(current.booking)}
        className="flex flex-col gap-1.5 text-left disabled:cursor-default"
      >
        <span className="flex flex-col items-start gap-1">
          <b className="line-clamp-2 text-[15px] leading-tight break-words">{court.name}</b>
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase',
              look?.chip ?? 'bg-muted text-muted-foreground',
            )}
          >
            {look?.label ?? 'Libre'}
          </span>
        </span>
        {s && current ? (
          <>
            <Ring progress={s.kind === 'waiting' ? null : s.progress} className={look?.ring}>
              <span className="font-[family-name:var(--font-display)] text-foreground">
                <span
                  className={cn(
                    'block font-extrabold tabular-nums',
                    s.kind === 'waiting' && s.late === 0 ? 'text-xl' : 'text-[26px]',
                    s.kind === 'over' && 'text-destructive',
                    (s.kind === 'soon' || (s.kind === 'waiting' && s.late > 0)) && 'text-warning-foreground',
                  )}
                >
                  {/* Siempre minutos, como en los demás estados: cuánto falta o cuánto se pasó. */}
                  {s.kind === 'waiting'
                    ? s.late > 0
                      ? `+${s.late}'`
                      : s.late < 0
                        ? `${-s.late}'`
                        : 'Ahora'
                    : s.kind === 'over'
                      ? `+${s.over}'`
                      : `${s.left}'`}
                </span>
              </span>
            </Ring>
            {/* Afuera del anillo: "hasta 16:52" no entra en el hueco del centro. */}
            <span className="text-center text-xs font-semibold text-muted-foreground tabular-nums">
              {s.kind === 'waiting'
                ? `${s.late > 0 ? 'era' : 'a las'} ${formatTime(current.booking.startsAt, timezone)}`
                : `hasta ${formatTime(s.endsAt.toISOString(), timezone)}`}
            </span>
            <span className="truncate text-center text-[13px] text-muted-foreground">{who(current.booking)}</span>
          </>
        ) : (
          <span className="py-6 text-center text-sm text-muted-foreground">Sin turno ahora</span>
        )}
      </button>
      {s && s.kind !== 'waiting' && s.overlap > 0 && (
        <p className="flex items-center justify-center gap-1 rounded-md bg-warning-soft px-1.5 py-1 text-xs text-warning-foreground">
          <AlertTriangle className="size-3 shrink-0" aria-hidden /> se pisa {s.overlap}&apos;
        </p>
      )}
      {current && s?.kind === 'waiting' && (
        <Button size="md" disabled={disabled} onClick={() => onStart(current.booking)}>
          <Play aria-hidden /> Empezó
        </Button>
      )}
      {current && s?.kind === 'over' && (
        <Button size="md" disabled={disabled} onClick={() => onEnd(current.booking)}>
          <Check aria-hidden /> Terminó
        </Button>
      )}
      {next && row.nextStartable && (
        <Button size="md" variant="ghost" disabled={disabled} onClick={() => onStart(next)} className="px-2 text-sm">
          <Play aria-hidden /> Empezó {firstName(next)}
        </Button>
      )}
      <p className="mt-auto flex justify-between gap-1 border-t border-dashed pt-1.5 text-xs text-muted-foreground">
        <span>Sigue</span>
        {next ? (
          <span className="truncate">
            <b className="text-foreground tabular-nums">{formatTime(next.startsAt, timezone)}</b> {who(next)}
          </span>
        ) : (
          <span>nada más hoy</span>
        )}
      </p>
    </div>
  );
}
