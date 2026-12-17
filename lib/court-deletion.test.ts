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
});

describe('deletionLosses', () => {
  it('una cancha sin uso solo pierde sus horarios', () => {
    expect(deletionLosses(empty)).toEqual(['Sus horarios y precios.']);
  });

  it('cuenta historial, bloqueos y turnos fijos, en singular y plural', () => {
    const rule = { id: 'r', dayOfWeek: 2, startMinute: 1260, label: null, customerName: 'Los del martes' };
    expect(deletionLosses({ ...empty, pastBookings: 1, upcomingBlocks: 2, recurring: [rule, rule] })).toEqual([
      'Sus horarios y precios.',
      'El historial: 1 turno jugado.',
      '2 bloqueos por venir.',
      '2 turnos fijos.',
    ]);
  });
});

describe('toNotify', () => {
  it('deja afuera los turnos sin jugador o sin teléfono', () => {
    const d = { ...empty, upcoming: [upcoming('Ana', '+5491164000003'), upcoming(null, null), upcoming('Beto', null)] };
    expect(toNotify(d, TZ).map((u) => u.name)).toEqual(['Ana']);
  });

  it('marca las fechas del turno fijo que se termina, en la hora del club; otro día, hora o jugador queda suelto', () => {
    // 2030-01-08 es martes; 23:00Z = 20:00 en Argentina.
    const rule = { id: 'r1', dayOfWeek: 2, startMinute: 1200, label: 'Los del martes', customerName: 'Ana' };
    const ana = upcoming('Ana', '+5491164000003');
    const d = {
      ...empty,
      recurring: [rule],
      upcoming: [
        { ...ana, id: 'fija' },
        { ...ana, id: 'otra hora', startsAt: '2030-01-09T00:00:00Z' },
        { ...ana, id: 'otro dia', startsAt: '2030-01-09T23:00:00Z' },
        upcoming('Beto', '+5491164000004'),
      ],
    };
    expect(toNotify(d, TZ).map((u) => u.endedRecurringId)).toEqual(['r1', undefined, undefined, undefined]);
  });
});
