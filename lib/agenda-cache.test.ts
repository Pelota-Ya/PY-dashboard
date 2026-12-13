import { describe, expect, it } from 'vitest';
import { patchBooking } from './agenda-cache';
import type { Agenda, AgendaMonth, AgendaWeek, PanelBooking } from './types/panel';

const b = (id: string, startedAt: string | null = null) =>
  ({ id, courtId: 'c1', status: 'confirmed', startedAt }) as PanelBooking;
const started = b('x', '2026-12-09T22:00:00.000Z');

describe('patchBooking', () => {
  it('Día: reemplaza el turno en bookings', () => {
    const day = { date: '2026-12-09', timezone: 'tz', courts: [], bookings: [b('x'), b('y')], recurringConflicts: [] };
    expect(patchBooking<Agenda>(day, started)?.bookings).toEqual([started, b('y')]);
  });

  it('Semana: lo reemplaza dentro de su día', () => {
    const week: AgendaWeek = {
      from: '2026-12-07',
      to: '2026-12-13',
      timezone: 'tz',
      days: [
        { date: '2026-12-08', courts: [], bookings: [b('z')], recurringConflicts: [] },
        { date: '2026-12-09', courts: [], bookings: [b('x')], recurringConflicts: [] },
      ],
    };
    const out = patchBooking(week, started);
    expect(out?.days[1].bookings).toEqual([started]);
    expect(out?.days[0].bookings).toEqual([b('z')]);
  });

  it('Mes: no tiene turnos, queda igual (antes tiraba TypeError)', () => {
    const month: AgendaMonth = {
      month: '2026-12',
      timezone: 'tz',
      days: [{ date: '2026-12-09', bookings: 3, free: 1, open: true }],
    };
    expect(patchBooking(month, started)).toBe(month);
  });

  it('sin datos en caché, nada', () => {
    expect(patchBooking(undefined, started)).toBeUndefined();
  });
});
