'use client';

import { ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '@/components/sheet';
import { formatTime } from '@/lib/format';
import { courtsNow, inPlay } from '@/lib/turn-timer';
import type { Agenda, PanelBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

const minutes = (s: { kind: string; left?: number; over?: number }) =>
  s.kind === 'over' ? `+${s.over}'` : `${s.left}'`;
const TONE = { over: 'text-destructive', soon: 'text-warning-foreground', playing: 'text-foreground' } as const;
const BAR = { over: 'bg-destructive', soon: 'bg-warning', playing: 'bg-primary' } as const;

/**
 * Barra fija abajo con el turno que termina primero (como las actividades en vivo del celular). Tocarla abre todos
 * los que están en juego, el más urgente arriba, y los que esperan.
 */
export function LiveBar({ agenda, now, onOpen }: { agenda: Agenda; now: Date; onOpen: (b: PanelBooking) => void }) {
  const [open, setOpen] = useState(false);
  const tz = agenda.timezone;
  const rows = inPlay(agenda, now);
  const waiting = courtsNow(agenda, now).filter((r) => r.current?.state.kind === 'waiting');
  const first = rows[0];
  if (!first && !open) return null;

  return (
    <>
      {first && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 rounded-[22px] bg-foreground px-4 py-2.5 text-left text-background shadow-xl md:inset-x-auto md:bottom-6 md:left-[calc(14rem+1.25rem)] md:w-96"
        >
          <span
            className="size-2.5 shrink-0 rounded-full bg-accent shadow-[0_0_0_4px_rgb(200_242_90/0.2)]"
            aria-hidden
          />
          <span className="min-w-0 flex-1 leading-tight">
            <b className="block truncate">
              {first.court.name} {first.current.state.kind === 'over' ? 'terminó' : 'termina'}
            </b>
            <span className="flex items-center gap-1 text-xs text-on-dark-muted">
              <span className="truncate">{first.current.booking.customer?.name ?? ''}</span>
              {rows.length > 1 && <span className="shrink-0">· y {rows.length - 1} más en juego</span>}
              <ChevronUp className="size-3.5 shrink-0" aria-hidden />
            </span>
          </span>
          <span
            className={cn(
              'font-[family-name:var(--font-display)] text-[28px] font-extrabold tabular-nums',
              first.current.state.kind === 'over' ? 'text-on-dark-destructive' : 'text-on-dark-warning',
            )}
          >
            {minutes(first.current.state)}
          </span>
        </button>
      )}
      {open && (
        <Sheet title="En juego ahora" onClose={() => setOpen(false)}>
          {rows.length === 0 && <p className="text-muted-foreground">No hay turnos en juego ahora.</p>}
          <ul className="flex flex-col">
            {rows.map(({ court, current: { booking: b, state: s }, next }) =>
              s.kind === 'waiting' ? null : (
                <li key={b.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpen(b);
                    }}
                    className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 py-3 text-left"
                  >
                    <span className="min-w-0">
                      <b>{court.name}</b>{' '}
                      <span className="text-sm text-muted-foreground">· {b.customer?.name ?? 'Sin nombre'}</span>
                      <span
                        className={cn(
                          'block text-[13px]',
                          s.kind === 'over' ? 'text-destructive' : 'text-muted-foreground',
                        )}
                      >
                        {s.kind === 'over' ? 'terminó' : 'termina'} {formatTime(s.endsAt.toISOString(), tz)}
                        {next && ` · sigue ${next.customer?.name ?? 'otro turno'} ${formatTime(next.startsAt, tz)}`}
                        {s.overlap > 0 && ` · se pisa ${s.overlap}'`}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'row-span-2 font-[family-name:var(--font-display)] text-[30px] font-extrabold tabular-nums',
                        TONE[s.kind],
                      )}
                    >
                      {minutes(s)}
                    </span>
                    <span className="col-span-2 mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <i className={cn('block h-full', BAR[s.kind])} style={{ width: `${s.progress * 100}%` }} />
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
          {waiting.length > 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              Esperando:{' '}
              {waiting.map((r) => `${r.court.name} (${formatTime(r.current!.booking.startsAt, tz)})`).join(', ')}.
            </p>
          )}
        </Sheet>
      )}
    </>
  );
}
