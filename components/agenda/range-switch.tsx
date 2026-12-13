import { CalendarDays, CalendarRange, Sun } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';
import type { AgendaRange } from '@/lib/agenda-url';

const OPTIONS = [
  { value: 'dia', label: 'Día', Icon: Sun },
  { value: 'semana', label: 'Semana', Icon: CalendarRange },
  { value: 'mes', label: 'Mes', Icon: CalendarDays },
] as const;

/** Día (lo de siempre), Semana (una cancha, de lunes a domingo) o Mes (cuántos turnos y libres tiene cada día). */
export function RangeSwitch({ value, onChange }: { value: AgendaRange; onChange: (v: AgendaRange) => void }) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 sm:flex" role="group" aria-label="Vista de la agenda">
      {OPTIONS.map(({ value: v, label, Icon }) => (
        <Chip key={v} className="justify-center px-2 sm:px-4" active={value === v} onClick={() => onChange(v)}>
          <Icon className="size-4" aria-hidden /> {label}
        </Chip>
      ))}
    </div>
  );
}
