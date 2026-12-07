'use client';

import { Check, Play, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui-pasto';
import { useNow } from '@/hooks/use-now';
import { useStartTurn } from '@/hooks/use-start-turn';
import { formatTime } from '@/lib/format';
import { canStart, realEnd, START_MAX_AGE_MS, startCorrections } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';

/** En el detalle del turno: marcar "Empezó", o ver a qué hora empezó, corregirla, sacar el contador o marcar "Terminó". */
export function TurnSection({
  clubId,
  booking: b,
  courtName,
  timezone,
}: {
  clubId: string;
  booking: PanelBooking;
  courtName: string;
  timezone: string;
}) {
  const now = useNow(15_000);
  const turn = useStartTurn(clubId, timezone);
  if (b.kind !== 'booking' || (b.status !== 'confirmed' && b.status !== 'completed')) return null;

  if (!b.startedAt) {
    if (!canStart(b, now)) return null;
    return (
      <Button className="mt-5" disabled={turn.pending} onClick={() => turn.start({ booking: b, courtName })}>
        <Play aria-hidden /> Empezó
      </Button>
    );
  }

  const end = realEnd(b)!;
  // Igual que la API: después de 7 días ya no se corrige ni se saca.
  const editable = now.getTime() - Date.parse(b.startsAt) <= START_MAX_AGE_MS;
  // Ya terminado: corregir la hora de inicio no tiene sentido (y podría quedar después del fin).
  const options = editable && !b.endedAt ? startCorrections(b, now) : [];
  return (
    <div className="mt-5 rounded-[var(--radius)] border p-3.5">
      <p>
        <b>Empezó {formatTime(b.startedAt, timezone)}</b>{' '}
        <span className="text-muted-foreground">
          {b.endedAt
            ? `· terminó ${formatTime(b.endedAt, timezone)}`
            : `· termina ${formatTime(end.toISOString(), timezone)}`}
        </span>
      </p>
      {editable &&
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
      {options.length > 0 && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">¿Empezaron a otra hora?</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {options.map((o) => (
              <button
                key={o.label}
                type="button"
                disabled={turn.pending}
                onClick={() => turn.start({ booking: b, courtName, at: o.at, quiet: true })}
                className="h-11 rounded-full border-[1.5px] px-3 text-[13px] font-semibold disabled:opacity-50"
              >
                {o.label} ({formatTime(o.at.toISOString(), timezone)})
              </button>
            ))}
          </div>
        </>
      )}
      {editable && (
        <Button
          size="md"
          variant="ghost"
          className="mt-3 w-full"
          disabled={turn.pending}
          onClick={() => turn.unstart(b)}
        >
          <Undo2 aria-hidden /> No empezó: sacar el contador
        </Button>
      )}
    </div>
  );
}
