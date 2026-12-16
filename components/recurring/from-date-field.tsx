'use client';

import { useState } from 'react';
import { Chip, inputClass } from '@/components/ui-pasto';
import { formatDayShort } from '@/lib/format';

/** "¿Desde cuándo?" rige el cambio: las próximas fechas del turno fijo a un toque, o cualquier otra. */
export function FromDateField({
  dates,
  value,
  min,
  max,
  onChange,
}: {
  /** Las próximas fechas del turno fijo como está hoy. */
  dates: string[];
  value: string;
  min: string;
  max: string;
  onChange: (date: string) => void;
}) {
  const [other, setOther] = useState(false);
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">¿Desde cuándo?</legend>
      <div className="flex flex-wrap gap-2">
        {dates.map((d) => (
          <Chip
            key={d}
            active={!other && value === d}
            className="tabular-nums"
            onClick={() => {
              setOther(false);
              onChange(d);
            }}
          >
            {formatDayShort(d)}
          </Chip>
        ))}
        <Chip active={other} onClick={() => setOther(true)}>
          Otra fecha
        </Chip>
      </div>
      {other && (
        <input
          type="date"
          aria-label="Desde qué fecha"
          min={min}
          max={max}
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className={inputClass}
        />
      )}
      <p className="text-[13px] text-muted-foreground">Las fechas anteriores quedan como están.</p>
    </fieldset>
  );
}
