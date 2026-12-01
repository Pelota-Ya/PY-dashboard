import { api } from '@/lib/api-client';
import type { Agenda, ManualBookingInput, Me, PanelBooking, PanelClub, PanelCourt } from '@/lib/types/panel';

export const authService = {
  login: (email: string, password: string) =>
    api<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
  me: () => api<Me>('/auth/me'),
};

const club = (id: string) => `/clubs/${encodeURIComponent(id)}`;

export const clubService = {
  get: (clubId: string) => api<PanelClub>(club(clubId)),
  courts: (clubId: string) => api<PanelCourt[]>(`${club(clubId)}/courts`),
  agenda: (clubId: string, date: string) => api<Agenda>(`${club(clubId)}/agenda?date=${encodeURIComponent(date)}`),
};

export const bookingsService = {
  create: (clubId: string, input: ManualBookingInput) =>
    api<PanelBooking>(`${club(clubId)}/bookings`, { method: 'POST', body: JSON.stringify(input) }),
  cancel: (clubId: string, bookingId: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' }),
};
