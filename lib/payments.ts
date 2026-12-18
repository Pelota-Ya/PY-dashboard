import { plural } from '@/lib/agenda';
import { formatPrice } from '@/lib/format';
import type { PanelBooking, PaymentMethod, PendingPayments } from '@/lib/types/panel';

export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'Efectivo', transfer: 'Transferencia' };
/** Lo mismo que acepta la API. */
export const MAX_PLAYERS = 50;

export const playersText = (n: number) => `${n} ${plural(n, 'jugador', 'jugadores')}`;

/** El turno terminó: pasó su hora o el encargado marcó "Terminó". Recién ahí se reclama lo que falta. */
export const isOver = (b: PanelBooking, now: Date) => !!b.endedAt || Date.parse(b.endsAt) <= now.getTime();

export interface PaymentMark {
  tone: 'paid' | 'partial' | 'unpaid';
  /** Para la tarjeta de la lista. */
  long: string;
  /** Para el bloque angosto de la grilla. */
  short: string;
}

/** La marca de cobro en la agenda: solo en turnos terminados que se cobran. */
export function paymentMark(b: PanelBooking, now: Date): PaymentMark | null {
  if (!b.paymentStatus || !isOver(b, now)) return null;
  if (b.paymentStatus === 'paid') return { tone: 'paid', long: 'Pagado', short: 'Pagado' };
  const due = formatPrice(b.dueAmount);
  if (b.paymentStatus === 'unpaid') return { tone: 'unpaid', long: `Sin pagar · ${due}`, short: `Debe ${due}` };
  return { tone: 'partial', long: `${paidText(b)} · faltan ${due}`, short: `Faltan ${due}` };
}

export const paidText = (b: PanelBooking) => `Pagaron ${b.paidPlayers} de ${b.players}`;

/** "5 turnos, 2 de días anteriores". */
export function pendingText({ count, earlier }: PendingPayments): string {
  const turns = `${count} ${plural(count, 'turno', 'turnos')}`;
  if (!earlier.count) return turns;
  return earlier.count === count ? `${turns} de días anteriores` : `${turns}, ${earlier.count} de días anteriores`;
}

/** Lo que quedaría después de anotar un monto a mano. Es solo el aviso previo: lo que vale lo calcula la API. */
export function afterPayment(b: PanelBooking, amount: number, players: number) {
  const due = Math.max(0, b.dueAmount - amount);
  const left = due === 0 ? 0 : Math.max(1, b.playersLeft - players);
  return { due, left, each: left ? Math.min(due, Math.ceil(due / left / 100) * 100) : 0 };
}

/** La URL de la Agenda con "Por cobrar" abierto, y el turno elegido si viene uno. */
export const chargeHref = (clubId: string, bookingId = '1') => `/${clubId}/hoy?cobros=${bookingId}`;
