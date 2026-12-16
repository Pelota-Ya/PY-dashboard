import { describe, expect, it } from 'vitest';
import {
  describeNotification,
  latestAt,
  needsAction,
  onlyToSolve,
  receivedAt,
  withoutNotification,
} from './notifications';
import type { ClubNotification } from './types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const n = (data: Partial<ClubNotification> = {}): ClubNotification => ({
  key: 'a:created',
  type: 'new_booking',
  at: '2026-12-16T12:00:00.000Z',
  customerName: 'Juan Pérez',
  courtName: 'Cancha 1',
  // Sábado 19/12 a las 21:30 en el club; en UTC ya es domingo.
  startsAt: '2026-12-20T00:30:00.000Z',
  unread: true,
  ...data,
});
const text = (data: Partial<ClubNotification>, today = '2026-12-16') => describeNotification(n(data), 'c1', TZ, today);

describe('notificaciones', () => {
  it('usa el día del club, no el de UTC, y lleva a ese día de la agenda', () => {
    expect(text({})).toEqual({
      title: 'Reserva nueva: Juan Pérez',
      detail: 'sáb 19/12, 21:30 · Cancha 1',
      href: '/c1/hoy?fecha=2026-12-19',
    });
    expect(text({}, '2026-12-19').detail).toBe('hoy, 21:30 · Cancha 1');
  });

  it('dice cuándo llegó en hora de Buenos Aires', () => {
    // 01:15 UTC del 17 son las 22:15 del 16 en Buenos Aires.
    const late = n({ at: '2026-12-17T01:15:00.000Z' });
    expect(receivedAt(late, TZ, '2026-12-16')).toBe('Recibida hoy, 22:15');
    expect(receivedAt(late, TZ, '2026-12-17')).toBe('Recibida mié 16/12, 22:15');
  });

  it('el pedido de turno fijo lleva a Turnos fijos', () => {
    expect(text({ type: 'recurring_request' })).toEqual({
      title: 'Juan Pérez quiere un turno fijo',
      detail: 'Los sábados a las 21:30 · Cancha 1',
      href: '/c1/turnos-fijos',
    });
  });

  it('sin nombre, el texto igual se entiende', () => {
    const types = [
      'pending_approval',
      'recurring_conflict',
      'recurring_request',
      'customer_cancelled',
      'approval_expired',
      'new_booking',
    ] as const;
    expect(types.map((type) => text({ type, customerName: null }).title)).toEqual([
      'Una reserva espera tu aprobación',
      'Un turno fijo no tiene lugar',
      'Un jugador quiere un turno fijo',
      'Un jugador canceló',
      'Se canceló sola la reserva',
      'Reserva nueva',
    ]);
    expect(types.filter((type) => needsAction(n({ type })))).toEqual(types.slice(0, 3));
  });

  it('la más nueva no es necesariamente la primera', () => {
    expect(latestAt([n(), n({ at: '2026-12-16T13:00:00.000Z' }), n({ at: '2026-12-15T13:00:00.000Z' })])).toBe(
      '2026-12-16T13:00:00.000Z',
    );
  });

  it('al quitar una, la cuenta de nuevas baja solo si era nueva', () => {
    const list = { unread: 1, items: [n(), n({ key: 'b:created', unread: false })] };
    expect(withoutNotification(list, 'b:created').unread).toBe(1);
    expect(withoutNotification(list, 'a:created')).toEqual({ unread: 0, items: [list.items[1]] });
  });
});

describe('onlyToSolve', () => {
  it('"Eliminar todas" deja lo que hay que resolver, con su cuenta de nuevas', () => {
    const pending = n({ key: 'p:created', type: 'pending_approval', unread: true });
    const conflict = n({ key: 'c:conflict', type: 'recurring_conflict', unread: false });
    const list = { unread: 3, items: [pending, conflict, n({ key: 'a:created' })] };
    expect(onlyToSolve(list)).toEqual({ unread: 1, items: [pending, conflict] });
  });
});
