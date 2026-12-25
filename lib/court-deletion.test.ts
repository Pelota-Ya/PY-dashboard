import { describe, expect, it } from 'vitest';
import { deletionLosses, toNotify } from '@/lib/court-deletion';
import type { CourtDeletion } from '@/lib/types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const empty: CourtDeletion = { courtName: 'Cancha 1', pastBookings: 0, upcoming: [], upcomingBlocks: 0, recurring: [] };
const upcoming = (customerName: string | null, customerPhone: string | null) => ({
  id: customerName ?? 'x',
  startsAt: '2030-01-08T23:00:00Z',
  endsAt: '2030-01-09T00:00:00Z',
  customerName,
  customerPhone,
  recurringBookingId: null as string | null,
});
/** Ana, todos los martes a las 21:00. */
const rule: CourtDeletion['recurring'][number] = {
  id: 'r1',
  dayOfWeek: 2,
  startMinute: 1260,
  weeksOfMonth: [1, 2, 3, 4, 5],
  endsOn: null,
  nextDate: '2030-01-22',
  kept: [],
  continues: null,
  label: null,
  customerName: 'Ana',
  customerPhone: '+5491164000003',
};

describe('deletionLosses', () => {
  it('una cancha sin uso solo pierde sus horarios', () => {
    expect(deletionLosses(empty)).toEqual(['Sus horarios y precios.']);
  });

  it('cuenta historial, bloqueos y turnos fijos, en singular y plural', () => {
    expect(deletionLosses({ ...empty, pastBookings: 1, upcomingBlocks: 2, recurring: [rule, rule] })).toEqual([
      'Sus horarios y precios.',
      'El historial: 1 turno jugado.',
      '2 bloqueos por venir.',
      '2 turnos fijos.',
    ]);
  });
});

describe('toNotify', () => {
  const ana = upcoming('Ana', '+5491164000003');

  it('deja afuera los turnos sin jugador o sin teléfono', () => {
    const d = { ...empty, upcoming: [ana, upcoming(null, null), upcoming('Beto', null)] };
    const { turns, ended } = toNotify(d, TZ);
    expect(turns.map((t) => t.name)).toEqual(['Ana']);
    expect(ended).toEqual([]);
  });

  it('las fechas del turno fijo que se termina van con él, aunque estén movidas; el tocayo queda suelto', () => {
    const d = {
      ...empty,
      recurring: [rule],
      upcoming: [
        { ...ana, id: 'fija', startsAt: '2030-01-16T00:00:00Z', recurringBookingId: 'r1' },
        { ...ana, id: 'movida', startsAt: '2030-01-11T01:00:00Z', recurringBookingId: 'r1' },
        { ...ana, id: 'tocayo', startsAt: '2030-01-09T00:00:00Z', customerPhone: '+5491164000009' },
        { ...ana, id: 'de otra cancha', recurringBookingId: 'r2' },
      ],
    };
    const { turns, ended } = toNotify(d, TZ);
    expect(turns.map((t) => t.id)).toEqual(['tocayo', 'de otra cancha']);
    // Desde la movida (jueves 10 a las 22:00), pero sigue siendo "los martes a las 21:00".
    expect(ended).toEqual([expect.objectContaining({ id: 'r1', dayOfWeek: 2, startMinute: 1260, from: '2030-01-10' })]);
  });

  it('una fecha que quedó con otro jugador se le avisa a ese jugador', () => {
    const d = {
      ...empty,
      recurring: [rule],
      upcoming: [{ ...upcoming('Beto', '+5491164000004'), recurringBookingId: 'r1' }],
    };
    expect(toNotify(d, TZ)).toMatchObject({ turns: [{ name: 'Beto' }], ended: [{ name: 'Ana' }] });
  });

  it('un turno fijo sin fechas agendadas avisa igual, desde la próxima que le toca', () => {
    const { ended } = toNotify({ ...empty, recurring: [rule] }, TZ);
    expect(ended).toEqual([expect.objectContaining({ name: 'Ana', from: '2030-01-22' })]);
  });

  it('con fecha de fin y solo fechas agendadas, van como turnos cancelados: el turno fijo puede seguir en otra cancha', () => {
    const old = { ...rule, endsOn: '2030-01-14', nextDate: null };
    const d = { ...empty, recurring: [old], upcoming: [{ ...ana, recurringBookingId: 'r1' }] };
    expect(toNotify(d, TZ)).toMatchObject({ turns: [{ name: 'Ana' }], ended: [] });
    // Si además le quedaban fechas sin agendar, se avisa que se termina: si no, nadie le dice que esas no van.
    expect(toNotify({ ...d, recurring: [{ ...old, nextDate: '2030-02-05' }] }, TZ)).toMatchObject({
      turns: [],
      ended: [{ from: '2030-01-08' }],
    });
  });

  it('sin ninguna fecha por delante no hay nada que avisar', () => {
    const over = { ...rule, endsOn: '2030-01-14', nextDate: null };
    expect(toNotify({ ...empty, recurring: [over] }, TZ)).toEqual({ turns: [], ended: [] });
  });
});
