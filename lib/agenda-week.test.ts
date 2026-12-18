import { describe, expect, it } from 'vitest';
import { agendaWeekGrid, freePrefill, weekCourts, weekTitle } from './agenda-week';
import { NO_PAYMENT } from './payments.fixture';
import type { AgendaDay, AgendaWeek, PanelBooking } from './types/panel';

const TZ = 'America/Argentina/Buenos_Aires'; // UTC-3

/** "2026-12-07", "18:00" → instante UTC (Buenos Aires es UTC-3 todo el año). */
const at = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`).toISOString();

const slot = (date: string, from: string, to: string, free = true, toDate = date) => ({
  startsAt: at(date, from),
  endsAt: at(toDate, to),
  price: 30000,
  free,
});

const booking = (over: Partial<PanelBooking>): PanelBooking => ({
  id: 'b',
  courtId: 'c1',
  startsAt: at('2026-12-08', '19:00'),
  endsAt: at('2026-12-08', '20:00'),
  status: 'confirmed',
  kind: 'booking',
  source: 'manual',
  code: null,
  price: 30000,
  blockReason: null,
  blockGroupId: null,
  recurringBookingId: null,
  occurrenceDate: null,
  moved: false,
  lastMove: null,
  cancellation: null,
  recurringRequest: null,
  customerTier: null,
  approvedAt: null,
  startedAt: null,
  endedAt: null,
  cancelReason: null,
  submittedName: null,
  nameMismatch: false,
  ...NO_PAYMENT,
  customer: { id: 'cu', name: 'Martín', phone: '+5491123456789', tier: 'known', strikes: 0 },
  ...over,
});

const court = (id: string, slots: AgendaDay['courts'][number]['slots'], slotMinutes = 60) => ({
  id,
  name: id === 'c1' ? 'Cancha 1' : 'Cancha 2',
  sportCode: 'futbol5',
  slotMinutes,
  autoStart: false,
  slots,
});

const DATES = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const week = (byDate: Record<string, Partial<AgendaDay>> = {}): AgendaWeek => ({
  from: DATES[0],
  to: DATES[6],
  timezone: TZ,
  days: DATES.map((date) => ({ date, courts: [], bookings: [], recurringConflicts: [], ...byDate[date] })),
});

const today = '2026-12-09';
const now = new Date(at(today, '19:30'));

describe('weekCourts', () => {
  it('junta las canchas de todos los días, sin repetir', () => {
    const w = week({
      '2026-12-07': { courts: [court('c1', [])] },
      '2026-12-12': { courts: [court('c1', []), court('c2', [])] },
    });
    expect(weekCourts(w).map((c) => c.id)).toEqual(['c1', 'c2']);
  });
});

describe('agendaWeekGrid', () => {
  it('las filas van de la apertura más temprana al cierre más tardío de la semana, en horas en punto', () => {
    const w = week({
      '2026-12-08': { courts: [court('c1', [slot('2026-12-08', '18:00', '19:00')])] },
      '2026-12-12': { courts: [court('c1', [slot('2026-12-12', '09:00', '10:30')], 90)] },
    });
    const g = agendaWeekGrid(w, 'c1', now, today);
    expect(g.from).toBe(9 * 60);
    expect(g.to).toBe(19 * 60);
  });

  it('los horarios seguidos forman un solo rango abierto', () => {
    const w = week({
      '2026-12-10': {
        courts: [
          court('c1', [
            slot('2026-12-10', '18:00', '19:00'),
            slot('2026-12-10', '19:00', '20:00', false),
            slot('2026-12-10', '21:00', '22:00'),
          ]),
        ],
      },
    });
    const day = agendaWeekGrid(w, 'c1', now, today).days[3];
    expect(day.open).toEqual([
      { from: 1080, to: 1200 },
      { from: 1260, to: 1320 },
    ]);
  });

  it('un turno de 90 min ocupa su duración, aunque las filas sean de una hora', () => {
    const w = week({
      '2026-12-10': {
        courts: [court('c1', [slot('2026-12-10', '18:00', '19:30', false)], 90)],
        bookings: [booking({ startsAt: at('2026-12-10', '18:00'), endsAt: at('2026-12-10', '19:30') })],
      },
    });
    const g = agendaWeekGrid(w, 'c1', now, today);
    expect(g.days[3].blocks[0]).toMatchObject({ from: 1080, to: 1170 });
    expect(g.to).toBe(20 * 60);
  });

  it('una franja que cruza la medianoche sigue al final del mismo día', () => {
    const w = week({
      '2026-12-11': {
        courts: [court('c1', [slot('2026-12-11', '23:30', '00:30', false, '2026-12-12')])],
        bookings: [booking({ startsAt: at('2026-12-11', '23:30'), endsAt: at('2026-12-12', '00:30') })],
      },
    });
    const g = agendaWeekGrid(w, 'c1', now, today);
    expect(g.days[4].open).toEqual([{ from: 1410, to: 1470 }]);
    expect(g.days[4].blocks[0]).toMatchObject({ from: 1410, to: 1470 });
    expect(g.to).toBe(25 * 60);
  });

  it('solo la cancha elegida, sin canceladas, y los bloqueos también', () => {
    const w = week({
      '2026-12-10': {
        courts: [court('c1', [slot('2026-12-10', '18:00', '19:00', false)])],
        bookings: [
          booking({ id: 'ok', startsAt: at('2026-12-10', '18:00'), endsAt: at('2026-12-10', '19:00') }),
          booking({ id: 'otra', courtId: 'c2' }),
          booking({ id: 'cancelada', status: 'cancelled' }),
          booking({
            id: 'lluvia',
            kind: 'block',
            blockReason: 'Lluvia',
            customer: null,
            startsAt: at('2026-12-10', '20:00'),
            endsAt: at('2026-12-10', '22:00'),
          }),
        ],
      },
    });
    const ids = agendaWeekGrid(w, 'c1', now, today).days.flatMap((d) => d.blocks.map((b) => b.booking.id));
    expect(ids).toEqual(['ok', 'lluvia']);
  });

  it('libres: los que no empezaron; un día pasado no ofrece ninguno', () => {
    const w = week({
      '2026-12-08': { courts: [court('c1', [slot('2026-12-08', '20:00', '21:00')])] },
      '2026-12-09': {
        courts: [court('c1', [slot(today, '19:00', '20:00'), slot(today, '20:00', '21:00')])],
      },
    });
    const g = agendaWeekGrid(w, 'c1', now, today);
    expect(g.days[1]).toMatchObject({ isPast: true, free: [] });
    expect(g.days[2].isToday).toBe(true);
    // Lo ya pasado se atenúa: el día de ayer entero y hoy hasta ahora (19:30); mañana, nada.
    expect(g.days[1].pastUntil).toBe(Infinity);
    expect(g.days[2].pastUntil).toBe(19 * 60 + 30);
    expect(g.days[3].pastUntil).toBeNull();
    expect(g.days[2].free.map((f) => f.from)).toEqual([1200]);
    // Lo pasado sigue abierto (en blanco), solo no se ofrece.
    expect(g.days[1].open).toEqual([{ from: 1200, to: 1260 }]);
  });

  it('una cancha sin horarios en la semana deja la grilla vacía', () => {
    const g = agendaWeekGrid(week(), 'c1', now, today);
    expect(g).toMatchObject({ from: 0, to: 0 });
    expect(g.days).toHaveLength(7);
  });
});

describe('weekTitle', () => {
  it('una semana dentro del mes y una que cruza de mes y de año', () => {
    expect(weekTitle('2026-12-07', '2026-12-13', today)).toBe('7–13 dic');
    expect(weekTitle('2026-12-28', '2027-01-03', today)).toBe('28 dic – 3 ene 2027');
  });
  it('con el año cuando no es el de hoy', () => {
    expect(weekTitle('2027-12-13', '2027-12-19', today)).toBe('13–19 dic 2027');
    expect(weekTitle('2025-12-08', '2025-12-14', today)).toBe('8–14 dic 2025');
  });
});

describe('freePrefill', () => {
  it('un hueco pasada la medianoche precarga el día siguiente, no el de la jornada', () => {
    const f = { startsAt: at('2026-12-12', '00:30'), price: 30000 };
    expect(freePrefill('c1', f, TZ)).toEqual({ courtId: 'c1', date: '2026-12-12', time: '00:30', price: 30000 });
  });
  it('uno de la tarde, ese mismo día', () => {
    expect(freePrefill('c1', { startsAt: at('2026-12-11', '19:00'), price: 1 }, TZ)).toMatchObject({
      date: '2026-12-11',
      time: '19:00',
    });
  });
});
