import { AlertTriangle } from 'lucide-react';
import { SlideToStart } from '@/components/turn-timer/slide-to-start';
import { formatTime } from '@/lib/format';

/** Debajo de la tarjeta del turno en la agenda de hoy: "Deslizá: empezaron". El contador va solo en Cronómetros. */
export function TurnRow({
  startable,
  occupiedUntil,
  timezone,
  onStart,
  disabled,
}: {
  startable: boolean;
  occupiedUntil: Date | null;
  timezone: string;
  onStart: () => void;
  disabled: boolean;
}) {
  return (
    <>
      {occupiedUntil && (
        <p className="mt-1.5 flex items-center gap-1 text-[13px] text-warning-foreground">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> Cancha ocupada hasta{' '}
          {formatTime(occupiedUntil.toISOString(), timezone)}
        </p>
      )}
      {startable && <SlideToStart onStart={onStart} disabled={disabled} />}
    </>
  );
}
