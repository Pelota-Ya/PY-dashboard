import { api } from '@/lib/api-client';
import type {
  Agenda,
  ClubAlerts,
  CustomerTier,
  ManualBookingInput,
  Me,
  PanelBooking,
  PanelClub,
  PanelCourt,
  TrustAction,
  WebBookingSettings,
} from '@/lib/types/panel';

export const authService = {
  login: (email: string, password: string) =>
    api<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
  me: () => api<Me>('/auth/me'),
};

/** Tope de la API por llamada a cancel-batch (ver docs/contrato-api.md). */
export const MAX_BATCH_CANCEL = 50;

const club = (id: string) => `/clubs/${encodeURIComponent(id)}`;

export const clubService = {
  get: (clubId: string) => api<PanelClub>(club(clubId)),
  courts: (clubId: string) => api<PanelCourt[]>(`${club(clubId)}/courts`),
  agenda: (clubId: string, date: string) => api<Agenda>(`${club(clubId)}/agenda?date=${encodeURIComponent(date)}`),
  alerts: (clubId: string) => api<ClubAlerts>(`${club(clubId)}/alerts`),
  ackBurst: (clubId: string) => api<void>(`${club(clubId)}/alerts/burst/ack`, { method: 'POST' }),
  /** Solo el dueño. */
  updateWebBookings: (clubId: string, s: WebBookingSettings) =>
    api<WebBookingSettings>(`${club(clubId)}/settings/web-bookings`, { method: 'PATCH', body: JSON.stringify(s) }),
};

export const customersService = {
  /** block: cualquier encargado. trust y reset: solo el dueño. */
  trust: (clubId: string, customerId: string, action: TrustAction) =>
    api<{ tier: CustomerTier; strikes: number }>(`${club(clubId)}/customers/${encodeURIComponent(customerId)}/trust`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),
};

const bookingAction = (clubId: string, bookingId: string, action: string) =>
  api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/${action}`, { method: 'POST' });

export const bookingsService = {
  create: (clubId: string, input: ManualBookingInput) =>
    api<PanelBooking>(`${club(clubId)}/bookings`, { method: 'POST', body: JSON.stringify(input) }),
  cancel: (clubId: string, bookingId: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' }),
  noShow: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'no-show'),
  attended: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'attended'),
  approve: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'approve'),
  reject: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'reject'),
  /** La API acepta hasta 50 por llamada: una ráfaga grande se cancela en tandas. */
  cancelBatch: async (clubId: string, bookingIds: string[]) => {
    let cancelled = 0;
    for (let i = 0; i < bookingIds.length; i += MAX_BATCH_CANCEL) {
      const r = await api<{ cancelled: number }>(`${club(clubId)}/bookings/cancel-batch`, {
        method: 'POST',
        body: JSON.stringify({ bookingIds: bookingIds.slice(i, i + MAX_BATCH_CANCEL) }),
      });
      cancelled += r.cancelled;
    }
    return { cancelled };
  },
};
