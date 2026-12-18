'use client';

import { Check, Clock, Play, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { LateStartBox } from '@/components/turn-timer/late-start-box';
import { Button } from '@/components/ui-pasto';
import { useNow } from '@/hooks/use-now';
import { useStartTurn } from '@/hooks/use-start-turn';
import { formatTime } from '@/lib/format';
import { autoStarted, canStart, realEnd, START_MAX_AGE_MS } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';

/** En el detalle del turno: marcar "Empezó", o ver a qué hora empezó, sacar el contador o marcar "Terminó". */
export function TurnSection({
  clubId,
  booking: b,
  courtName,
  timezone,
  autoStart,
  next,
}: {
  clubId: string;
  booking: PanelBooking;
  courtName: string;
  timezone: string;
  /** La cancha arranca los cronómetros sola. */
  autoStart: boolean;
  next: PanelBooking | null;
}) {
  const now = useNow(15_000);
  const turn = useStartTurn(clubId);
  const [late, setLate] = useState(false);
  if (b.kind !== 'booking' || (b.status !== 'confirmed' && b.status !== 'completed')) return null;

  if (autoStarted(b, autoStart, now))
    return (
      <div className="mt-5 rounded-[var(--radius)] border p-3.5">
        <p>
          <b>Arrancó solo a las {formatTime(b.startsAt, timezone)}</b>{' '}
          <span className="text-muted-foreground">· termina {formatTime(b.endsAt, timezone)}</span>
        </p>
        {late ? (
          <LateStartBox
            booking={b}
            next={next}
            timezone={timezone}
            now={now}
            pending={turn.pending}
            onSave={(startedAt) => turn.start({ booking: b, courtName, startedAt })}
            onCancel={() => setLate(false)}
          />
        ) : (
          <>
            <Button
              size="md"
              className="mt-3 w-full"
              disabled={turn.pending}
              onClick={() => turn.end({ booking: b, courtName })}
            >
              <Check aria-hidden /> Terminó: la cancha quedó libre
            </Button>
            <Button
              size="md"
              variant="ghost"
              className="mt-3 w-full"
              disabled={turn.pending}
              onClick={() => setLate(true)}
            >
              <Clock aria-hidden /> Empezaron más tarde
            </Button>
          </>
        )}
      </div>
    );

  if (!b.startedAt) {
    if (!canStart(b, now)) return null;
    return (
      <Button className="mt-5" disabled={turn.pending} onClick={() => turn.start({ booking: b, courtName })}>
        <Play aria-hidden /> Empezó
      </Button>
    );
  }

  const reserved = formatTime(b.startsAt, timezone);
  const end = realEnd(b)!;
  // Igual que la API: después de 7 días ya no se corrige ni se saca.
  const recent = now.getTime() - Date.parse(b.startsAt) <= START_MAX_AGE_MS;
  // En una cancha automática el turno termina solo a su hora: después no queda nada para marcar.
  const over = autoStart && now >= end;
  const sameStart = b.startedAt === b.startsAt;
  const backToAuto = autoStart && !over && !sameStart;
  return (
    <div className="mt-5 rounded-[var(--radius)] border p-3.5">
      <p>
        <b>Empezó {formatTime(b.startedAt, timezone)}</b>{' '}
        <span className="text-muted-foreground">
          {b.endedAt
            ? `· terminó ${formatTime(b.endedAt, timezone)}`
            : `· ${over ? 'terminó' : 'termina'} ${formatTime(end.toISOString(), timezone)}`}
        </span>
      </p>
      {recent &&
        !over &&
        (b.endedAt ? (
          <Button
            size="md"
            variant="ghost"
            className="mt-3 w-full"
            disabled={turn.pending}
            onClick={() => turn.unend(b)}
          >
            <Undo2 aria-hidden /> Siguen jugando: volver el contador
          </Button>
        ) : (
          <Button
            size="md"
            className="mt-3 w-full"
            disabled={turn.pending}
            onClick={() => turn.end({ booking: b, courtName })}
          >
            <Check aria-hidden /> Terminó: la cancha quedó libre
          </Button>
        ))}
      {recent && (
        <Button
          size="md"
          variant="ghost"
          className="mt-3 w-full"
          disabled={turn.pending}
          onClick={() => {
            setLate(false);
            turn.unstart(b, autoStart && !over);
          }}
        >
          <Undo2 aria-hidden /> {backToAuto ? `Contar desde las ${reserved}` : 'No empezó: sacar el contador'}
        </Button>
      )}
    </div>
  );
}
