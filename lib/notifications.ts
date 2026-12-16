import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { ClubNotification, ClubNotifications } from '@/lib/types/panel';

const TO_SOLVE: ClubNotification['type'][] = ['pending_approval', 'recurring_conflict', 'recurring_request'];

/** Esperan una decisión del club; el resto son novedades. */
export const needsAction = (n: ClubNotification) => TO_SOLVE.includes(n.type);

/** La más nueva de la lista, que no es la primera: arriba va lo que hay que resolver. */
export const latestAt = (items: ClubNotification[]) =>
  items.reduce((max, n) => (Date.parse(n.at) > Date.parse(max) ? n.at : max), items[0].at);

/** La lista sin una notificación, con la cuenta de nuevas al día. */
export function withoutNotification(list: ClubNotifications, key: string): ClubNotifications {
  const items = list.items.filter((n) => n.key !== key);
  return { unread: items.filter((n) => n.unread).length, items };
}

/** "Eliminar todas" borra las novedades: lo que hay que resolver queda hasta que se resuelve. */
export function onlyToSolve(list: ClubNotifications): ClubNotifications {
  const items = list.items.filter(needsAction);
  return { unread: items.filter((n) => n.unread).length, items };
}

const WEEKDAYS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

/** "hoy, 21:30" o "sáb 19/12, 21:30", en la hora del club. */
function formatWhen(iso: string, tz: string, today: string) {
  const date = localDate(iso, tz);
  return `${date === today ? 'hoy' : formatDayShort(date)}, ${formatTime(iso, tz)}`;
}

/** Cuándo llegó: con "Recibida" no se confunde con el horario del turno. */
export const receivedAt = (n: ClubNotification, tz: string, today: string) => `Recibida ${formatWhen(n.at, tz, today)}`;

/** Qué dice cada notificación y a qué pantalla lleva. */
export function describeNotification(n: ClubNotification, clubId: string, tz: string, today: string) {
  const date = localDate(n.startsAt, tz);
  const time = formatTime(n.startsAt, tz);
  const place = `${formatWhen(n.startsAt, tz, today)} · ${n.courtName}`;
  const href = `/${clubId}/hoy?fecha=${date}`;
  const who = n.customerName;
  switch (n.type) {
    case 'pending_approval':
      return { title: `${who ?? 'Una reserva'} espera tu aprobación`, detail: place, href };
    case 'recurring_conflict':
      return { title: `${who ?? 'Un turno fijo'} no tiene lugar`, detail: place, href };
    case 'recurring_request':
      return {
        title: `${who ?? 'Un jugador'} quiere un turno fijo`,
        detail: `Los ${WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]} a las ${time} · ${n.courtName}`,
        href: `/${clubId}/turnos-fijos`,
      };
    case 'customer_cancelled':
      return { title: `${who ?? 'Un jugador'} canceló`, detail: `${place}. El horario quedó libre`, href };
    case 'approval_expired':
      return {
        title: `Se canceló sola la reserva${who ? ` de ${who}` : ''}`,
        detail: `${place}. Nadie la aprobó a tiempo`,
        href,
      };
    case 'new_booking':
      return { title: who ? `Reserva nueva: ${who}` : 'Reserva nueva', detail: place, href };
  }
}
