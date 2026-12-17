'use client';

import { Plus } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';
import { type GridY, TimeGrid } from '@/components/week/time-grid';
import { DAY_NAMES } from '@/lib/recurring';
import { type WeekDay, weekGrid } from '@/lib/recurring-week';
import { toTime } from '@/lib/schemas/court';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Alto mínimo de un hueco libre (44 px tocables): las canchas de turnos cortos se estiran. */
const MIN_SLOT_PX = 48;
/** Alto mínimo de un turno que no va todas las semanas: entran el nombre y sus semanas en dos renglones. */
const MIN_WEEKS_PX = 56;

/**
 * Semana "tipo" de una cancha: qué turnos fijos tiene cada día y qué inicios quedan libres para ofrecer. En el celular
 * entran 3 días y se desliza; en la compu, los 7.
 */
export function WeekGrid({
  courts,
  courtId,
  rules,
  today,
  onCourt,
  onFree,
  onRule,
}: {
  courts: PanelCourt[];
  courtId: string;
  rules: RecurringBooking[];
  today: string;
  onCourt: (courtId: string) => void;
  onFree: (dayOfWeek: number, minute: number) => void;
  onRule: (ruleId: string) => void;
}) {
  const court = courts.find((c) => c.id === courtId) ?? courts[0];
  const grid = weekGrid(court, rules, today);
  // Los turnos del mismo horario en semanas distintas se apilan: la grilla se estira para que cada uno se lea.
  const scale = Math.max(
    1,
    MIN_SLOT_PX / court.slotMinutes,
    ...grid.days.flatMap((d) =>
      d.rules.filter((r) => r.weeks || r.period || r.shifted).map((r) => MIN_WEEKS_PX / r.height),
    ),
  );
  const height = (grid.to - grid.from) * scale;

  return (
    <section aria-label={`Semana de ${court.name}`} className="mt-4">
      {courts.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Cancha">
          {courts.map((c) => (
            <Chip key={c.id} active={c.id === court.id} onClick={() => onCourt(c.id)}>
              {c.name}
            </Chip>
          ))}
        </div>
      )}

      {height === 0 ? (
        <p className="mt-4 text-muted-foreground">
          {court.name} no tiene horarios cargados. Cargalos en Club para ofrecer turnos fijos.
        </p>
      ) : (
        <>
          <p className="mt-3 text-[13px] text-muted-foreground">
            Tocá un horario libre para cargar un turno fijo ahí. Los huecos solo tienen en cuenta los turnos fijos: si
            alguna fecha choca con una reserva suelta o un bloqueo, te avisamos al guardar.
            <span className="md:hidden"> Deslizá para ver los otros días.</span>
          </p>
          <TimeGrid
            from={grid.from}
            to={grid.to}
            scale={scale}
            gaps={grid.gaps}
            columns={grid.days.map((d) => ({
              key: String(d.dayOfWeek),
              header: d.label,
              open: d.open,
              children: (y) => (
                <DayItems d={d} slotPx={court.slotMinutes * scale} y={y} onFree={onFree} onRule={onRule} />
              ),
            }))}
          />
        </>
      )}
    </section>
  );
}

function DayItems({
  d,
  slotPx,
  y,
  onFree,
  onRule,
}: {
  d: WeekDay;
  slotPx: number;
  y: GridY;
  onFree: (dayOfWeek: number, minute: number) => void;
  onRule: (ruleId: string) => void;
}) {
  const dayName = DAY_NAMES[d.dayOfWeek].toLowerCase();
  // Huecos y turnos fijos mezclados por hora: así el Tab los recorre en el orden en que se ven.
  return [...d.free.map((m) => ({ at: m, free: m })), ...d.rules.map((r) => ({ at: r.startMinute, rule: r }))]
    .sort((x, z) => x.at - z.at)
    .map((item) => {
      if ('free' in item) {
        const m = item.free;
        return (
          <button
            key={`f${m}`}
            type="button"
            onClick={() => onFree(d.dayOfWeek, m)}
            aria-label={`Cargar un turno fijo el ${dayName} a las ${toTime(m)}`}
            className="absolute inset-x-1 flex items-center justify-center gap-1 rounded-md text-[12px] text-muted-foreground hover:bg-secondary focus-visible:bg-secondary"
            style={{ top: y(m) + 1, height: slotPx - 2 }}
          >
            <Plus className="size-3.5" aria-hidden />
            <span className="tabular-nums">{toTime(m)}</span>
          </button>
        );
      }
      const r = item.rule;
      const note = [r.weeks, r.period].filter(Boolean).join(' · ');
      const height = y(r.top + r.height) - y(r.top);
      return (
        <button
          key={r.id}
          type="button"
          onClick={() => onRule(r.id)}
          aria-label={`${r.title}, ${r.weeks ? `${r.weeks} ${dayName} del mes` : dayName} de ${toTime(r.startMinute)} a ${toTime(r.startMinute + r.durationMinutes)}${r.period ? `, ${r.period}` : ''}. Ver el turno fijo`}
          className="absolute inset-x-1 z-[1] overflow-hidden rounded-md bg-primary px-1.5 py-1 text-left text-primary-foreground shadow-sm"
          style={{
            top: y(r.top) + 1,
            height: Math.max(height - 2, 44),
          }}
        >
          <span className="block truncate text-[13px] leading-tight font-bold">{r.title}</span>
          {/* Con semanas no se repite la hora (está en la columna de la izquierda), salvo que el bloque esté corrido. */}
          <span className={cn('block text-[11px] leading-tight tabular-nums opacity-90', !note && 'truncate')}>
            {[(r.shifted || !r.weeks) && toTime(r.startMinute), note].filter(Boolean).join(' · ')}
          </span>
        </button>
      );
    });
}
