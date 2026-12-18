import { api } from '@/lib/api-client';
import type { PanelBooking, PaymentMethod, PendingPayments } from '@/lib/types/panel';

const club = (clubId: string) => `/clubs/${encodeURIComponent(clubId)}`;
const booking = (clubId: string, id: string) => `${club(clubId)}/bookings/${encodeURIComponent(id)}`;

export interface NewPayment {
  players: number;
  method: PaymentMethod;
  /** El `paidAmount` que se ve: si cambió, la API no anota (PAYMENT_CHANGED). */
  expectedPaid: number;
  /** Sin monto, la API calcula la parte de esos jugadores. */
  amount?: number;
}

export const paymentsService = {
  pending: (clubId: string) => api<PendingPayments>(`${club(clubId)}/payments/pending`),
  add: (clubId: string, bookingId: string, body: NewPayment) =>
    api<{ paymentId: string; amount: number; booking: PanelBooking }>(`${booking(clubId, bookingId)}/payments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Lo anula: queda tachado en el historial. */
  void: (clubId: string, bookingId: string, paymentId: string) =>
    api<PanelBooking>(`${booking(clubId, bookingId)}/payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' }),
  setPlayers: (clubId: string, bookingId: string, players: number) =>
    api<PanelBooking>(`${booking(clubId, bookingId)}/players`, { method: 'PATCH', body: JSON.stringify({ players }) }),
};
