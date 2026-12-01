// Espejo de cancha-ya-api/docs/contrato-api.md (secciones Auth y Panel). Actualizar en el mismo PR si cambia la API.

export type ClubRole = 'owner' | 'staff';

export interface Me {
  id: string;
  name: string;
  email: string;
  clubs: { id: string; name: string; slug: string; role: ClubRole }[];
}

export interface PanelClub {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  cancellationHours: number;
  lifecycle: string;
}

export interface PanelCourt {
  id: string;
  name: string;
  description: string | null;
  sportCode: string;
  slotMinutes: number;
  active: boolean;
  priceRules: { id: string; dayOfWeek: number; startMinute: number; endMinute: number; price: number }[];
}

export type BookingSource = 'web' | 'manual' | 'recurring';

export interface PanelBooking {
  id: string;
  courtId: string;
  startsAt: string;
  endsAt: string;
  status: 'confirmed' | 'cancelled' | 'no_show' | 'completed';
  kind: 'booking' | 'block';
  source: BookingSource;
  code: string | null;
  price: number | null;
  blockReason: string | null;
  recurringBookingId: string | null;
  customer: { name: string; phone: string } | null;
}

export interface Agenda {
  date: string;
  timezone: string;
  courts: {
    id: string;
    name: string;
    sportCode: string;
    slotMinutes: number;
    slots: { startsAt: string; endsAt: string; price: number; free: boolean }[];
  }[];
  bookings: PanelBooking[];
  /** Fechas de turnos fijos que no se pudieron agendar (chocan con otra reserva o un bloqueo). */
  recurringConflicts: {
    id: string;
    recurringBookingId: string;
    courtId: string;
    startsAt: string;
    label: string | null;
    customerName: string;
  }[];
}

export interface ManualBookingInput {
  kind: 'booking' | 'block';
  courtId: string;
  startsAt: string;
  endsAt: string;
  customerName?: string;
  customerPhone?: string;
  price?: number;
  blockReason?: string;
}
