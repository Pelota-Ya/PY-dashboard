import { describe, expect, it } from 'vitest';
import { groupByPhone } from '@/lib/notify-players';
import { cancelNoticeMany } from '@/lib/whatsapp';

describe('groupByPhone', () => {
  it('junta los turnos del mismo teléfono y ordena por el primer turno', () => {
    const p = (id: string, phone: string, startsAt: string) => ({
      id,
      name: `N ${phone}`,
      phone,
      startsAt,
      courtName: 'C1',
    });
    const groups = groupByPhone([
      p('a', '+1', '2026-12-08T23:00:00Z'),
      p('b', '+2', '2026-12-06T23:00:00Z'),
      p('c', '+1', '2026-12-01T23:00:00Z'),
    ]);
    expect(groups.map((g) => [g.phone, g.turns.map((t) => t.id)])).toEqual([
      ['+1', ['c', 'a']],
      ['+2', ['b']],
    ]);
  });
});

describe('cancelNoticeMany', () => {
  const base = { customerName: 'Rodrigo Sosa', clubName: 'Club Los Aromos' };
  it('con un turno es el mensaje de siempre', () => {
    expect(cancelNoticeMany({ ...base, turns: [{ day: 'mar 1/12', time: '21:00', courtName: 'Cancha 2' }] })).toBe(
      'Hola Rodrigo, te escribimos de Club Los Aromos. Tuvimos que cancelar tu turno del mar 1/12 a las 21:00 en la Cancha 2. Disculpá las molestias. Si querés, te buscamos otro horario.',
    );
  });

  it('con varios, un solo mensaje con todos', () => {
    const turns = [
      { day: 'mar 1/12', time: '21:00', courtName: 'Cancha 2' },
      { day: 'jue 3/12', time: '21:00', courtName: 'Cancha 2' },
      { day: 'mar 8/12', time: '20:00', courtName: 'Cancha 1' },
    ];
    expect(cancelNoticeMany({ ...base, turns })).toBe(
      'Hola Rodrigo, te escribimos de Club Los Aromos. Tuvimos que cancelar tus turnos del mar 1/12 a las 21:00 en la Cancha 2, del jue 3/12 a las 21:00 en la Cancha 2 y del mar 8/12 a las 20:00 en la Cancha 1. Disculpá las molestias. Si querés, te buscamos otros horarios.',
    );
  });
});

describe('mensaje sin el nombre del club', () => {
  it('dice "del club" en vez de dejar el hueco', () => {
    expect(
      cancelNoticeMany({
        customerName: 'Ana',
        clubName: '',
        turns: [{ day: 'mar 1/12', time: '21:00', courtName: 'Cancha 2' }],
      }),
    ).toMatch(/^Hola Ana, te escribimos del club\. Tuvimos que cancelar/);
  });
});
