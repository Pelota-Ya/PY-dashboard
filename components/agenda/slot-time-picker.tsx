'use client';

import { useState } from 'react';
import { Chip, Skeleton } from '@/components/ui-pasto';
import { formatTime } from '@/lib/format';
import type { Agenda } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

type Slot = Agenda['courts'][number]['slots'][number];

/** Los horarios del día mientras cargan: 4 filas de 4 (un día típico de turnos de 60 min) y el botón "Otro horario". */
export function SlotTimePickerSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="sr-only">
        Cargando horarios…
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: 16 }, (_, i) => (
          <Skeleton key={i} className="h-11 rounded-[var(--radius)]" />
        ))}
      </div>
      <Skeleton className="h-11 w-28 rounded-full" />
    </div>
  );
}

/**
 * Horarios de la cancha en ese día, como en la grilla del jugador: los libres se tocan, los ocupados (turno o
 * bloqueo) se ven tachados y no se pueden elegir. "Otro horario" deja cargar una hora libre (ej. 19:30) para
 * turnos de mostrador; igual se avisa si se pisa con algo.
 */
export function SlotTimePicker({
  slots,
  timezone,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  slots: Slot[];
  timezone: string;
  value: string;
  onChange: (hhmm: string) => void;
  invalid?: boolean;
  /** Id del error del campo: al volver a la hora, el lector de pantalla lo lee. */
  describedBy?: string;
}) {
  const times = slots.map((s) => ({ hhmm: formatTime(s.startsAt, timezone), free: s.free }));
  const isSlotTime = times.some((t) => t.hhmm === value);
  const [custom, setCustom] = useState(Boolean(value) && !isSlotTime);

  if (!slots.length) {
    return <p className="text-sm text-muted-foreground">Esta cancha no abre ese día.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {!custom && (
        <div
          className="grid grid-cols-4 gap-1.5"
          role="radiogroup"
          aria-label="Hora"
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          {times.map((t) => (
            <button
              key={t.hhmm}
              type="button"
              role="radio"
              aria-checked={value === t.hhmm}
              disabled={!t.free}
              aria-label={t.free ? t.hhmm : `${t.hhmm}, ocupado`}
              onClick={() => onChange(t.hhmm)}
              className={cn(
                'h-11 rounded-[var(--radius)] border-[1.5px] font-bold tabular-nums',
                !t.free && 'cursor-not-allowed border-slot-taken bg-slot-taken text-slot-taken-fg line-through',
                t.free && value !== t.hhmm && 'border-slot-free-border bg-slot-free text-slot-free-fg',
                t.free && value === t.hhmm && 'border-slot-selected bg-slot-selected text-slot-selected-fg',
              )}
            >
              {t.hhmm}
            </button>
          ))}
        </div>
      )}
      {custom && (
        <input
          type="time"
          step={900}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Hora"
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="h-12 w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
        />
      )}
      <Chip
        className="self-start"
        onClick={() => {
          setCustom((c) => !c);
          onChange('');
        }}
      >
        {custom ? 'Elegir de los horarios' : 'Otro horario'}
      </Chip>
    </div>
  );
}
