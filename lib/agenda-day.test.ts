import { describe, expect, it } from 'vitest';
import { agendaDayGrid, closedRanges, sideBySide } from './agenda-day';
import type { Agenda, PanelBooking } from './types/panel';

const today = '2026-12-09';
const tomorrow = '2026-12-10';
const at = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`).toISOString();
const now = new Date(at(today, '19:30'));

const slot = (from: string, to: string, free = true, date = today, toDate = date) => ({
  startsAt: at(date, from),
  endsAt: at(toDate, to),
  price: 30000,
  free,
});
const court = (id: string, slots: Agenda['courts'][number]['slots'], slotMinutes = 60) => ({
  id,
  name: id,
  sportCode: 'futbol5',
  slotMinutes,
  autoStart: false,
  slots,
});
const booking = (over: Partial<PanelBooking>) =>
  ({
    id: 'b',
    courtId: 'c1',
    startsAt: at(today, '19:00'),
    endsAt: at(today, '20:00'),
    status: 'confirmed',
    kind: 'booking',
    ...over,
  }) as PanelBooking;
const agenda = (over: Partial<Agenda>): Agenda => ({
  date: today,
  timezone: 'America/Argentina/Buenos_Aires',
  courts: [],
  bookings: [],
  recurringConflicts: [],
  ...over,
});

describe('agendaDayGrid', () => {
  it('una columna por cancha, con las mismas horas para todas y cada turno en la suya', () => {
    const g = agendaDayGrid(
      agenda({
        courts: [
          court('c1', [slot('19:00', '20:00', false), slot('20:00', '21:00')]),
          court('c2', [slot('17:30', '19:00'), slot('20:30', '22:00')], 90),
          court('c3', []),
        ],
        bookings: [booking({}), booking({ id: 'x', status: 'cancelled', courtId: 'c2' })],
      }),
      now,
      today,
    );
    expect(g).toMatchObject({ from: 17 * 60, to: 22 * 60, shortest: 60 });
    expect(g.columns.map((c) => c.court.id)).toEqual(['c1', 'c2', 'c3']);
    expect(g.columns.map((c) => c.day.blocks.map((b) => b.booking.id))).toEqual([['b'], [], []]);
    // El de las 17:30 ya empezó: no se ofrece.
    expect(g.columns.map((c) => c.day.free.map((f) => f.from))).toEqual([[1200], [1230], []]);
  });

  it('el turno más corto manda en el alto, aunque dure menos que los de la cancha', () => {
    const half = booking({ endsAt: at(today, '19:30') });
    const a = agenda({ courts: [court('c1', [slot('19:00', '20:00')])], bookings: [half] });
    expect(agendaDayGrid(a, now, today).shortest).toBe(30);
    const quarter = booking({ endsAt: at(today, '19:15') });
    expect(agendaDayGrid({ ...a, bookings: [quarter] }, now, today).shortest).toBe(30);
  });

  it('un turno de una cancha desactivada tiene su columna', () => {
    const a = agenda({ courts: [court('c1', [])], bookings: [booking({ courtId: 'vieja' })] });
    const g = agendaDayGrid(a, now, today);
    expect(g.columns[1]).toMatchObject({ court: { name: 'Cancha desactivada' }, day: { blocks: [{ from: 1140 }] } });
    expect(g).toMatchObject({ from: 1140, to: 1200 });
  });

  it('de madrugada, la jornada de anoche sigue en curso; a la mañana siguiente ya pasó', () => {
    const a = agenda({
      courts: [court('c1', [slot('23:30', '00:30', false, today, tomorrow), slot('00:30', '01:30', true, tomorrow)])],
    });
    const night = agendaDayGrid(a, new Date(at(tomorrow, '00:10')), tomorrow).columns[0].day;
    expect(night).toMatchObject({ pastUntil: 1450, free: [{ from: 1470 }] });
    const morning = agendaDayGrid(a, new Date(at(tomorrow, '09:00')), tomorrow).columns[0].day;
    expect(morning).toMatchObject({ pastUntil: Infinity, free: [] });
  });

  it('sin canchas abiertas queda vacía', () => {
    expect(agendaDayGrid(agenda({ courts: [court('c1', [])] }), now, today)).toMatchObject({ from: 0, to: 0 });
  });
});

describe('sideBySide', () => {
  it('el que no vino y el que lo reemplazó se reparten el ancho; los demás lo ocupan entero', () => {
    const block = (from: number, to: number) => ({ from, to, booking: booking({}) });
    const blocks = [block(0, 60), block(60, 120), block(60, 120), block(90, 150), block(150, 210)];
    const lanes = sideBySide(blocks);
    expect(blocks.map((b) => lanes.get(b))).toEqual([
      { index: 0, of: 1 },
      { index: 0, of: 3 },
      { index: 1, of: 3 },
      { index: 2, of: 3 },
      { index: 0, of: 1 },
    ]);
  });
});

describe('closedRanges', () => {
  it('antes, en el medio y después de lo abierto', () => {
    const open = [
      { from: 60, to: 120 },
      { from: 180, to: 240 },
    ];
    expect(closedRanges(open, 0, 300)).toEqual([
      { from: 0, to: 60 },
      { from: 120, to: 180 },
      { from: 240, to: 300 },
    ]);
    expect(closedRanges([{ from: 0, to: 300 }], 0, 300)).toEqual([]);
  });
});
