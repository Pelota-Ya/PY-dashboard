import { CalendarRange, List } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';

export type RecurringViewMode = 'lista' | 'semana';

/** Lista (los turnos fijos de un día de la semana) o Semana (la grilla de una cancha, para ver qué queda libre). */
export function ViewSwitch({
  value,
  onChange,
}: {
  value: RecurringViewMode;
  onChange: (v: RecurringViewMode) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:flex" role="group" aria-label="Vista">
      <Chip className="justify-center px-2 sm:px-4" active={value === 'lista'} onClick={() => onChange('lista')}>
        <List className="size-4" aria-hidden /> Lista
      </Chip>
      <Chip className="justify-center px-2 sm:px-4" active={value === 'semana'} onClick={() => onChange('semana')}>
        <CalendarRange className="size-4" aria-hidden /> Semana
      </Chip>
    </div>
  );
}
