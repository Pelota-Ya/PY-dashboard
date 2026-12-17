import { CalendarDays, CalendarRange, Sun } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';
import type { AgendaRange } from '@/lib/agenda-url';
import { cn } from '@/lib/utils';

const OPTIONS = [
  { value: 'dia', label: 'Día', Icon: Sun },
  { value: 'semana', label: 'Semana', Icon: CalendarRange },
  { value: 'mes', label: 'Mes', Icon: CalendarDays },
] as const;

/** Día (lo de siempre), Semana (una cancha, de lunes a domingo) o Mes (cuántos turnos y libres tiene cada día). */
export function RangeSwitch({
  value,
  onChange,
  compact = false,
  children,
}: {
  value: AgendaRange;
  onChange: (v: AgendaRange) => void;
  /** En el encabezado del Día: en la compu comparte el renglón con el título y los botones. */
  compact?: boolean;
  /** Acción al lado de las vistas, en el mismo renglón para no bajar la agenda en el celular. */
  children?: React.ReactNode;
}) {
  return (
    <div className={cn('flex gap-2', compact ? 'mt-2 w-full md:mt-0 md:w-auto' : 'mt-4')}>
      <div
        className={cn('grid grow grid-cols-[auto_auto_auto] gap-2 sm:flex sm:grow-0', compact && 'md:gap-1')}
        role="group"
        aria-label="Vista de la agenda"
      >
        {OPTIONS.map(({ value: v, label, Icon }) => (
          <Chip
            key={v}
            className={cn('justify-center px-2 sm:px-4', compact && 'md:px-3')}
            active={value === v}
            onClick={() => onChange(v)}
          >
            {/* En el celular, solo el texto: el renglón lo comparten las tres vistas y la acción. */}
            <Icon className={cn('size-4 max-sm:hidden', compact && 'md:hidden')} aria-hidden /> {label}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  );
}
