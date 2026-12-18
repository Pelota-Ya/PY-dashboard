import { describe, expect, it } from 'vitest';
import { afterPayment, chargeHref, paymentMark, pendingText } from './payments';
import { NO_PAYMENT } from './payments.fixture';
import type { PanelBooking, PendingPayments } from './types/panel';

const START = '2026-12-01T23:00:00.000Z';
const END = '2026-12-02T00:00:00.000Z';
const booking = (over: Partial<PanelBooking>) =>
  ({
    ...NO_PAYMENT,
    startsAt: START,
    endsAt: END,
    endedAt: null,
    paymentStatus: 'unpaid',
    dueAmount: 38000,
    playersLeft: 10,
    ...over,
  }) as PanelBooking;
// Intl separa el "$" con un espacio duro.
const plain = (s?: string) => s?.replace(/\u00a0/g, ' ');

describe('paymentMark', () => {
  const after = new Date('2026-12-02T00:30:00Z');
  const during = new Date('2026-12-01T23:30:00Z');

  it('mientras se juega no reclama nada', () => {
    expect(paymentMark(booking({}), during)).toBeNull();
  });
  it('justo a la hora en que termina, ya lo marca', () => {
    expect(paymentMark(booking({}), new Date(END))?.tone).toBe('unpaid');
  });
  it('si marcaron "Terminó" antes de hora, también', () => {
    expect(paymentMark(booking({ endedAt: '2026-12-01T23:20:00.000Z' }), during)?.tone).toBe('unpaid');
  });
  it('un bloqueo, un cancelado o un "no vino" no llevan marca', () => {
    expect(paymentMark(booking({ paymentStatus: null }), after)).toBeNull();
  });
  it('dice cuánto falta con palabras', () => {
    expect(plain(paymentMark(booking({}), after)?.long)).toMatch(/^Sin pagar · \$ ?38\.000$/);
    const partial = booking({ paymentStatus: 'partial', paidPlayers: 6, dueAmount: 15200, playersLeft: 4 });
    expect(plain(paymentMark(partial, after)?.long)).toMatch(/^Pagaron 6 de 10 · faltan \$ ?15\.200$/);
    expect(plain(paymentMark(partial, after)?.short)).toMatch(/^Faltan \$ ?15\.200$/);
    expect(paymentMark(booking({ paymentStatus: 'paid', dueAmount: 0 }), after)?.long).toBe('Pagado');
  });
});

describe('afterPayment', () => {
  it('reparte lo que queda entre los que faltan, a $100 para arriba', () => {
    expect(afterPayment(booking({}), 20000, 3)).toEqual({ due: 18000, left: 7, each: 2600 });
  });
  it('si pagaron todos pero falta plata, queda uno por pagar', () => {
    expect(afterPayment(booking({}), 30050, 10)).toEqual({ due: 7950, left: 1, each: 7950 });
  });
  it('si dieron de más, no queda nada', () => {
    expect(afterPayment(booking({}), 40000, 2)).toEqual({ due: 0, left: 0, each: 0 });
  });
});

describe('pendingText', () => {
  const pending = (today: number, earlier: number) =>
    ({ count: today + earlier, today: { count: today }, earlier: { count: earlier } }) as PendingPayments;
  it.each([
    [1, 0, '1 turno'],
    [3, 2, '5 turnos, 2 de días anteriores'],
    [0, 2, '2 turnos de días anteriores'],
  ])('%i de hoy y %i de antes', (today, earlier, text) => {
    expect(pendingText(pending(today, earlier))).toBe(text);
  });
});

it('chargeHref abre "Por cobrar", con el turno si viene uno', () => {
  expect(chargeHref('c1')).toBe('/c1/hoy?cobros=1');
  expect(chargeHref('c1', 'b9')).toBe('/c1/hoy?cobros=b9');
});
