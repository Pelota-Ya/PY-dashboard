'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { readTodayView, saveTodayView, type TodayView } from '@/lib/view-preference';
import { cn } from '@/lib/utils';

const OPTIONS: { value: TodayView; title: string; text: string; preview: React.ReactNode }[] = [
  {
    value: 'agenda',
    title: 'Agenda con barra en vivo',
    text: 'La lista de turnos de siempre, con lo que termina primero fijo abajo.',
    preview: (
      <span className="grid h-full grid-rows-[1fr_1fr_1fr_12px] gap-[3px]">
        <i className="rounded border bg-card" />
        <i className="rounded border bg-card" />
        <i className="rounded border bg-card" />
        <i className="rounded-md bg-foreground" />
      </span>
    ),
  },
  {
    value: 'canchas',
    title: 'Canchas',
    text: 'Una tarjeta por cancha con su contador. Ideal para la compu o tablet del mostrador.',
    preview: (
      <span className="grid h-full grid-cols-2 gap-[3px]">
        <i className="rounded border border-destructive bg-destructive-soft" />
        <i className="rounded border border-warning bg-warning-soft" />
        <i className="rounded border bg-card" />
        <i className="rounded border bg-card" />
      </span>
    ),
  },
];

/** Con qué vista abre "Hoy" en este dispositivo. Cada encargado elige la suya. Radios nativos: flechas y lector andan solos. */
export function TurnViewSettings() {
  const [value, setValue] = useState<TodayView | null>(null);
  useEffect(() => setValue(readTodayView()), []);
  const pick = (v: TodayView) => {
    setValue(v);
    saveTodayView(v);
    toast.success(v === 'canchas' ? 'Hoy abre en Canchas' : 'Hoy abre en Agenda');
  };

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="sr-only">Cómo ver los turnos de hoy</legend>
      {OPTIONS.map((o) => (
        <label
          key={o.value}
          className={cn(
            'grid cursor-pointer grid-cols-[22px_1fr_80px] items-center gap-3 rounded-[var(--radius)] border-2 bg-card p-3 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-ring/25',
            value === o.value && 'border-primary',
          )}
        >
          <input
            type="radio"
            name="today-view"
            value={o.value}
            checked={value === o.value}
            onChange={() => pick(o.value)}
            className="size-[22px] accent-primary"
          />
          <span>
            <b className="block">{o.title}</b>
            <span className="block text-[13px] leading-snug text-muted-foreground">{o.text}</span>
          </span>
          <span aria-hidden className="h-16 rounded-lg border bg-background p-1">
            {o.preview}
          </span>
        </label>
      ))}
      <p className="text-[13px] text-muted-foreground">
        Se guarda en este dispositivo: cada encargado puede elegir la suya. Desde Hoy también podés cambiarla en el
        momento.
      </p>
    </fieldset>
  );
}
