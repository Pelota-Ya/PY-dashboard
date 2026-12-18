'use client';

import { useState } from 'react';
import { Button, Chip, inputClass } from '@/components/ui-pasto';
import { useReveal } from '@/hooks/use-reveal';
import { formatTime } from '@/lib/format';
import { lateStart, realEnd } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';

/** "Empezaron más tarde" en una cancha automática: recién, o a otra hora entre el inicio reservado y ahora. */
export function LateStartBox({
  booking: b,
  next,
  timezone,
  now,
  pending,
  onSave,
  onCancel,
}: {
  booking: PanelBooking;
  next: PanelBooking | null;
  timezone: string;
  now: Date;
  pending: boolean;
  /** Sin hora: ahora, con el reloj de la API. */
  onSave: (startedAt?: string) => void;
  onCancel: () => void;
}) {
  const { box } = useReveal(true);
  const [other, setOther] = useState(false);
  const [time, setTime] = useState('');
  const hour = (d: Date) => formatTime(d.toISOString(), timezone);
  const from = formatTime(b.startsAt, timezone);

  const started = other ? lateStart(b, time, now, timezone) : now;
  const end = started && realEnd({ ...b, startedAt: started.toISOString() })!;
  const overlap = end && next ? Math.round((end.getTime() - Date.parse(next.startsAt)) / 60_000) : 0;
  const bad = other && !!time && !started;

  return (
    <div ref={box} className="mt-3 flex scroll-mb-6 flex-col gap-3 border-t pt-3">
      <p className="font-semibold">¿A qué hora empezaron?</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="A qué hora empezaron">
        <Chip
          role="radio"
          aria-checked={!other}
          active={!other}
          className="justify-center"
          onClick={() => setOther(false)}
        >
          Recién
        </Chip>
        <Chip
          role="radio"
          aria-checked={other}
          active={other}
          className="justify-center"
          onClick={() => setOther(true)}
        >
          Otra hora
        </Chip>
      </div>
      {other && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Hora, entre las {from} y las {hour(now)}
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-invalid={bad}
            aria-describedby={bad ? 'late-start-error' : undefined}
            className={inputClass}
          />
        </label>
      )}
      {bad && (
        <p id="late-start-error" role="alert" className="text-[13px] text-destructive">
          Poné una hora entre las {from} y las {hour(now)}.
        </p>
      )}
      {started && end && (
        <p role="status" className="text-sm text-muted-foreground">
          Empezó {hour(started)} · termina {hour(end)}.{' '}
          {!next ? (
            'Después no hay nadie en esta cancha.'
          ) : overlap > 0 ? (
            <b className="text-foreground">
              Se pisa {overlap} min con el turno de las {formatTime(next.startsAt, timezone)}.
            </b>
          ) : (
            `No se pisa con el turno de las ${formatTime(next.startsAt, timezone)}.`
          )}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="md"
          disabled={pending || !started}
          onClick={() => onSave(other ? started?.toISOString() : undefined)}
        >
          {pending ? 'Guardando…' : 'Guardar la hora'}
        </Button>
        <Button size="md" variant="ghost" onClick={onCancel}>
          No, volver
        </Button>
      </div>
    </div>
  );
}
