'use client';

import { CalendarDays, CalendarSearch, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { addDays } from '@/lib/format';

const box = 'grid size-11 place-items-center rounded-xl border bg-card disabled:opacity-40';

/**
 * Flechas de día anterior y siguiente, "Hoy" (si se está en otro día) y, con `picker`, un selector de fecha. Lo usan la
 * Agenda y la Lista de turnos fijos. `min`/`max` frenan las flechas y el selector.
 */
export function DayNav({
  date,
  today,
  min,
  max,
  picker: withPicker = false,
  onChange,
}: {
  date: string;
  today: string;
  min?: string;
  max?: string;
  /** En la Agenda no va: en 320 px el header no entra con un cuarto botón. */
  picker?: boolean;
  onChange: (date: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    const el = picker.current;
    if (!el) return;
    // showPicker no está en navegadores viejos: ahí se le da el foco y el teclado lo abre.
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };
  return (
    <div className="flex shrink-0 gap-1.5 sm:gap-2">
      <button
        type="button"
        aria-label="Día anterior"
        disabled={!!min && date <= min}
        onClick={() => onChange(addDays(date, -1))}
        className={box}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      {date !== today && (
        <button
          type="button"
          onClick={() => onChange(today)}
          aria-label="Ir a hoy"
          className="grid h-11 min-w-11 place-items-center rounded-xl border bg-card text-sm font-semibold sm:px-3"
        >
          {/* En el celular, solo el ícono: así entran las flechas al lado del título. */}
          <span className="flex items-center gap-1">
            <CalendarDays className="size-4" aria-hidden /> <span className="max-sm:hidden">Hoy</span>
          </span>
        </button>
      )}
      {withPicker && (
        <span className="relative">
          <button type="button" aria-label="Elegir fecha" onClick={openPicker} className={box}>
            <CalendarSearch className="size-5" aria-hidden />
          </button>
          {/* Invisible debajo del botón: solo pone el calendario del sistema (en el celular, el nativo). Si recibe el
            foco (navegador sin showPicker), el lector de pantalla lo anuncia como "Fecha". */}
          <input
            ref={picker}
            type="date"
            tabIndex={-1}
            aria-label="Fecha"
            value={date}
            min={min}
            max={max}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            className="pointer-events-none absolute inset-0 opacity-0"
          />
        </span>
      )}
      <button
        type="button"
        aria-label="Día siguiente"
        disabled={!!max && date >= max}
        onClick={() => onChange(addDays(date, 1))}
        className={box}
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
