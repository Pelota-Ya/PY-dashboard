import { formatTime } from '@/lib/format';
import { startCorrections } from '@/lib/turn-timer';
import type { PanelBooking } from '@/lib/types/panel';

/** Aviso después de "Empezó": deshacer o corregir la hora sin abrir otra pantalla. */
export function StartedToast({
  booking: b,
  courtName,
  timezone,
  onUndo,
  onPick,
}: {
  booking: PanelBooking;
  courtName: string;
  timezone: string;
  onUndo: () => void;
  onPick: (at: Date) => void;
}) {
  const options = startCorrections(b, new Date()).filter((o) => o.label !== 'Ahora');
  return (
    <div className="w-[min(356px,calc(100vw-2rem))] rounded-2xl bg-foreground p-3.5 text-background shadow-xl">
      <div className="flex items-center justify-between gap-3">
        <b>
          {courtName} empezó {b.startedAt && formatTime(b.startedAt, timezone)}
        </b>
        <button type="button" onClick={onUndo} className="min-h-11 px-1 font-bold text-accent">
          Deshacer
        </button>
      </div>
      {options.length > 0 && (
        <>
          <p className="text-[13px] text-on-dark-muted">¿Empezaron antes?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {options.map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => onPick(o.at)}
                className="h-11 rounded-full border-[1.5px] border-white/30 px-3 text-[13px] font-semibold"
              >
                {o.label} ({formatTime(o.at.toISOString(), timezone)})
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
