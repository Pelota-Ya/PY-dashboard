import { describe, expect, it } from 'vitest';
import { groupByPhone } from '@/lib/notify-players';
import { cancelNoticeMany, recurringEndedNotice } from '@/lib/whatsapp';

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

  it('un turno fijo que se termina cuenta una vez, con su primera fecha, aparte de los sueltos', () => {
    const p = (id: string, startsAt: string, endedRecurringId?: string) => ({
      id,
      name: 'Ana',
      phone: '+1',
      startsAt,
      courtName: 'C1',
      endedRecurringId,
    });
    const [g, ...rest] = groupByPhone([
      p('b', '2026-12-29T23:00:00Z', 'r1'),
      p('a', '2026-12-22T23:00:00Z', 'r1'),
      p('s', '2026-12-24T23:00:00Z'),
      p('c', '2026-12-25T23:00:00Z', 'r2'),
    ]);
    expect(rest).toEqual([]);
    expect(g.ended.map((e) => [e.id, e.startsAt])).toEqual([
      ['r1', '2026-12-22T23:00:00Z'],
      ['r2', '2026-12-25T23:00:00Z'],
    ]);
    expect(g.turns.map((t) => t.id)).toEqual(['s']);
  });
});

describe('recurringEndedNotice', () => {
  const base = { customerName: 'Juan Pérez', clubName: 'Club Los Aromos' };
  const martes = { weekday: 'martes', time: '21:00', courtName: 'Cancha 1', from: 'mar 22/12' };

  it('dice que el turno fijo se termina, sin listar las fechas', () => {
    expect(recurringEndedNotice({ ...base, ended: [martes], turns: [] })).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Tuvimos que dar de baja tu turno fijo de los martes a las 21:00 en la Cancha 1, así que ya no corre desde el mar 22/12. Disculpá las molestias. Si querés, te buscamos otro horario.',
    );
  });

  it('con dos turnos fijos y uno suelto, todo en el mismo mensaje', () => {
    const ended = [martes, { ...martes, weekday: 'sábados', time: '18:00', from: 'sáb 26/12' }];
    const turns = [{ day: 'jue 24/12', time: '20:00', courtName: 'Cancha 1' }];
    expect(recurringEndedNotice({ ...base, ended, turns })).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Tuvimos que dar de baja tus turnos fijos de los martes a las 21:00 en la Cancha 1 (desde el mar 22/12) y de los sábados a las 18:00 en la Cancha 1 (desde el sáb 26/12), así que ya no corren. También cancelamos tu turno del jue 24/12 a las 20:00 en la Cancha 1. Disculpá las molestias. Si querés, te buscamos otros horarios.',
    );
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
