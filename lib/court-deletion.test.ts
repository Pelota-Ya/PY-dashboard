import { describe, expect, it } from 'vitest';
import { deletionLosses, toNotify } from '@/lib/court-deletion';
import type { CourtDeletion } from '@/lib/types/panel';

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
    expect(toNotify(d).map((u) => u.customerName)).toEqual(['Ana']);
  });
});
