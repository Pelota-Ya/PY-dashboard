import { addDays } from '@/lib/format';
import type { ClubPlan, PlanPayment } from '@/lib/types/panel';

export const METHOD_LABEL: Record<PlanPayment['method'], string> = {
  transfer: 'Transferencia',
  mercadopago: 'Mercado Pago',
  cash: 'Efectivo',
};

/** '2026-12-17' → '17/12/2026' */
export const formatDate = (date: string) => date.split('-').reverse().join('/');

/** Período [periodFrom, periodTo) como lo lee el club: "17/12/2026 al 16/01/2027". */
export const periodLabel = (p: Pick<PlanPayment, 'periodFrom' | 'periodTo'>) =>
  `${formatDate(p.periodFrom)} al ${formatDate(addDays(p.periodTo, -1))}`;

/** Aviso arriba del panel: vencido o a 7 días o menos de vencer. */
export const needsAttention = (p: Pick<ClubPlan, 'state' | 'daysLeft'>) =>
  p.state === 'overdue' || (p.state !== 'none' && p.daysLeft !== null && p.daysLeft <= 7);

const days = (n: number) => (n === 1 ? '1 día' : `${n} días`);
const left = (n: number) => (n === 0 ? 'vence hoy' : `${n === 1 ? 'falta' : 'faltan'} ${days(n)}`);

/** Una línea con el estado del plan. */
export function planSummary(p: Pick<ClubPlan, 'state' | 'dueOn' | 'daysLeft' | 'trialEndsOn'>): string {
  if (p.state === 'none' || !p.dueOn || p.daysLeft === null) return 'Todavía no hay un plan cargado para tu club.';
  const due = formatDate(p.dueOn);
  if (p.state === 'overdue') return `Venció el ${due} · hace ${days(-p.daysLeft)}`;
  // En prueba con un mes ya pagado, dueOn es el fin de lo pagado, no de la prueba.
  if (p.state === 'trial' && p.trialEndsOn && p.trialEndsOn !== p.dueOn)
    return `Prueba gratis hasta el ${formatDate(p.trialEndsOn)} · pagado hasta el ${due}`;
  return `${p.state === 'trial' ? 'Prueba gratis' : 'Pagado'} hasta el ${due} · ${left(p.daysLeft)}`;
}

/** Texto corto del aviso del layout. */
export function attentionText(p: Pick<ClubPlan, 'state' | 'daysLeft'>): string {
  if (p.state === 'overdue') return 'Tu plan de Pelota Ya está vencido.';
  const what = p.state === 'trial' ? 'Tu prueba gratis' : 'Tu plan';
  if (p.daysLeft === 0) return `${what} vence hoy.`;
  return `${what} vence en ${days(p.daysLeft ?? 0)}.`;
}
