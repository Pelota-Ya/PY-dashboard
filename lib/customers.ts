import { plural } from '@/lib/agenda';
import type { BookingStatus, CustomerSummary } from '@/lib/types/panel';

/** "3 jugados · 1 próximo · 1 faltazo": solo lo que no es cero; sin nada, "Todavía no jugó". */
export function customerStats(c: Pick<CustomerSummary, 'played' | 'upcoming' | 'noShows'>): string {
  const parts = [
    c.played && `${c.played} ${plural(c.played, 'jugado', 'jugados')}`,
    c.upcoming && `${c.upcoming} ${plural(c.upcoming, 'próximo', 'próximos')}`,
    c.noShows && `${c.noShows} ${plural(c.noShows, 'faltazo', 'faltazos')}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Todavía no jugó';
}

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  confirmed: 'Confirmado',
  pending_approval: 'Por aprobar',
  completed: 'Jugó',
  no_show: 'No vino',
  cancelled: 'Cancelado',
};
