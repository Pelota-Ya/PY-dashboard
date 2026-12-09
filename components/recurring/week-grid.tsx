'use client';

import { Plus } from 'lucide-react';
import { Chip } from '@/components/ui-pasto';
import { DAY_NAMES } from '@/lib/recurring';
import { gridHours, type WeekDay, weekGrid } from '@/lib/recurring-week';
import { toTime } from '@/lib/schemas/court';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';

/** Alto mínimo de un hueco libre (44 px tocables): las canchas de turnos cortos se estiran. */
const MIN_SLOT_PX = 48;

/**
 * Semana "tipo" de una cancha: qué turnos fijos tiene cada día y qué inicios quedan libres para ofrecer. En el celular
 * entran 3 días y se desliza; en la compu, los 7.
 */
export function WeekGrid({
  courts,
  courtId,
  rules,
  onCourt,
  onFree,
  onRule,
}: {
  courts: PanelCourt[];
  courtId: string;
  rules: RecurringBooking[];
  onCourt: (courtId: string) => void;
  onFree: (dayOfWeek: number, minute: number) => void;
  onRule: (ruleId: string) => void;
}) {
  const court = courts.find((c) => c.id === courtId) ?? courts[0];
  const grid = weekGrid(court, rules);
  const scale = Math.max(1, MIN_SLOT_PX / court.slotMinutes);
  const height = (grid.to - grid.from) * scale;
  const y = (minute: number) => (minute - grid.from) * scale;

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
          <div className="mt-2 flex snap-x snap-mandatory scroll-pl-12 overflow-x-auto rounded-[var(--radius)] border bg-card">
            <div className="sticky left-0 z-10 w-12 shrink-0 border-r bg-card">
              <div className="h-9 border-b" />
              <div className="relative" style={{ height }}>
                {gridHours(grid).map((m) => (
                  <span
                    key={m}
                    className="absolute right-1.5 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums first:translate-y-0"
                    style={{ top: y(m) }}
                  >
                    {toTime(m)}
                  </span>
                ))}
              </div>
            </div>
            {grid.days.map((d) => (
              <DayColumn
                key={d.dayOfWeek}
                d={d}
                hours={gridHours(grid)}
                height={height}
                slotPx={court.slotMinutes * scale}
                y={y}
                onFree={onFree}
                onRule={onRule}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function DayColumn({
  d,
  hours,
  height,
  slotPx,
  y,
  onFree,
  onRule,
}: {
  d: WeekDay;
  hours: number[];
  height: number;
  slotPx: number;
  y: (minute: number) => number;
  onFree: (dayOfWeek: number, minute: number) => void;
  onRule: (ruleId: string) => void;
}) {
  const dayName = DAY_NAMES[d.dayOfWeek].toLowerCase();
  return (
    <div className="min-w-0 shrink-0 basis-[30%] snap-start border-r last:border-r-0 md:basis-0 md:flex-1">
      <h3 className="grid h-9 place-items-center border-b text-sm font-bold">{d.label}</h3>
      {/* Fondo gris = cerrado; los rangos abiertos van en blanco encima. */}
      <div className="relative bg-muted" style={{ height }}>
        {d.open.map((o) => (
          <div
            key={o.from}
            className="absolute inset-x-0 bg-card"
            style={{ top: y(o.from), height: y(o.to) - y(o.from) }}
          />
        ))}
        {hours.map((m) => (
          <div key={m} className="absolute inset-x-0 border-t border-border/70" style={{ top: y(m) }} />
        ))}
        {d.open.length === 0 && (
          <span className="absolute inset-x-0 top-2 text-center text-[11px] text-muted-foreground">Cerrado</span>
        )}
        {/* Huecos y turnos fijos mezclados por hora: así el Tab los recorre en el orden en que se ven. */}
        {[...d.free.map((m) => ({ at: m, free: m })), ...d.rules.map((r) => ({ at: r.startMinute, rule: r }))]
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
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onRule(r.id)}
                aria-label={`${r.title}, ${dayName} de ${toTime(r.startMinute)} a ${toTime(r.startMinute + r.durationMinutes)}. Ver el turno fijo`}
                className="absolute inset-x-1 z-[1] overflow-hidden rounded-md bg-primary px-1.5 py-1 text-left text-primary-foreground shadow-sm"
                style={{
                  top: y(r.startMinute) + 1,
                  height: Math.max(y(r.startMinute + r.durationMinutes) - y(r.startMinute) - 2, 44),
                }}
              >
                <span className="block truncate text-[13px] leading-tight font-bold">{r.title}</span>
                <span className="block text-[11px] leading-tight tabular-nums opacity-90">{toTime(r.startMinute)}</span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
