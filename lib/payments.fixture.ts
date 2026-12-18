import type { PanelBooking } from './types/panel';

/** Los campos de cobro de un turno que no se cobra, para armar turnos en los tests. */
export const NO_PAYMENT = {
  paymentStatus: null,
  players: 10,
  usualPlayers: 10,
  paidAmount: 0,
  paidPlayers: 0,
  dueAmount: 0,
  playersLeft: 0,
  playerAmounts: [],
  payments: [],
} satisfies Partial<PanelBooking>;
