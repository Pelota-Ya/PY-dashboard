import type { Agenda, AgendaMonth, AgendaWeek, PanelBooking } from '@/lib/types/panel';

/** Lo que guarda la caché bajo `['agenda', clubId]`: el Día, la Semana o el Mes. */
export type AgendaCache = Agenda | AgendaWeek | AgendaMonth;

const swap = (bookings: PanelBooking[], b: PanelBooking) => bookings.map((x) => (x.id === b.id ? b : x));

/**
 * Pone la versión nueva de un turno en lo que haya en caché, sin esperar el refresco. El Día lo tiene en `bookings`, la
 * Semana en cada día y el Mes solo cuenta (no lo toca: se actualiza al invalidar).
 */
export function patchBooking<T extends AgendaCache>(data: T | undefined, b: PanelBooking): T | undefined {
  if (!data) return data;
  if ('bookings' in data) return { ...data, bookings: swap(data.bookings, b) };
  if ('from' in data) return { ...data, days: data.days.map((d) => ({ ...d, bookings: swap(d.bookings, b) })) };
  return data;
}
