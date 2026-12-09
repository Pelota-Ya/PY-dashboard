import { CalendarDays, CalendarRange, List } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';

export type RecurringViewMode = 'lista' | 'semana' | 'calendario';

/**
 * Lista (los turnos fijos de un día y el estado de esa fecha), Semana (la grilla de una cancha, para ver qué queda libre) o
 * Calendario (el mes del club, para saltear o reagendar fechas).
 */
export function ViewSwitch({
  value,
  onChange,
}: {
  value: RecurringViewMode;
  onChange: (v: RecurringViewMode) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 sm:flex" role="group" aria-label="Vista">
      <Chip className="justify-center px-2 sm:px-4" active={value === 'lista'} onClick={() => onChange('lista')}>
        <List className="size-4" aria-hidden /> Lista
      </Chip>
      <Chip className="justify-center px-2 sm:px-4" active={value === 'semana'} onClick={() => onChange('semana')}>
        <CalendarRange className="size-4" aria-hidden /> Semana
      </Chip>
      <Chip
        className="justify-center px-2 sm:px-4"
        active={value === 'calendario'}
        onClick={() => onChange('calendario')}
      >
        <CalendarDays className="size-4" aria-hidden /> Calendario
      </Chip>
    </div>
  );
}
