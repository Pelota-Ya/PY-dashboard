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

const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
const short = (d: string) => formatDate(d).slice(0, 5);

export type PlanBadge = { tone: 'ok' | 'warn' | 'bad'; text: string };

/** Píldora de estado arriba de la fecha de vencimiento. */
export function planBadge(p: Pick<ClubPlan, 'state' | 'dueOn' | 'daysLeft' | 'trialEndsOn'>): PlanBadge | null {
  if (p.state === 'none' || p.daysLeft === null) return null;
  if (p.state === 'overdue') return { tone: 'bad', text: 'Vencido' };
  if (needsAttention(p)) return { tone: 'warn', text: p.daysLeft === 0 ? 'Vence hoy' : `Vence en ${days(p.daysLeft)}` };
  return { tone: 'ok', text: p.state === 'trial' && p.trialEndsOn === p.dueOn ? 'Prueba gratis' : 'Al día' };
}

/** Rótulo arriba de la fecha grande. */
export function planDueLabel(p: Pick<ClubPlan, 'state' | 'dueOn' | 'trialEndsOn'>): string {
  if (p.state === 'overdue') return 'Venció el';
  return p.state === 'trial' && p.trialEndsOn === p.dueOn ? 'Prueba gratis hasta el' : 'Pagado hasta el';
}

/** Línea debajo de la fecha grande. */
export function planHint(p: Pick<ClubPlan, 'state' | 'daysLeft'>): string {
  if (p.daysLeft === null) return '';
  if (p.state === 'overdue') return `Venció hace ${days(-p.daysLeft)}. Pagá el mes para ponerte al día.`;
  if (needsAttention(p)) return 'Pagá antes de ese día para no cortar las reservas.';
  return `Tenés Pelota Ya hasta ese día · ${left(p.daysLeft)}`;
}

export type PlanBar = {
  /** Fracción (0–1) de la barra que es prueba gratis; el resto es pagado. */
  trial: number;
  /** Dónde está hoy (0–1). */
  now: number;
  legend: [string, string][];
};

/** Barra de "abono": desde hoy (o el inicio del período pago) hasta el vencimiento. */
export function planBar(
  p: Pick<ClubPlan, 'state' | 'dueOn' | 'daysLeft' | 'trialEndsOn' | 'payments'>,
): PlanBar | null {
  if ((p.state !== 'trial' && p.state !== 'active') || !p.dueOn || p.daysLeft === null) return null;
  const today = addDays(p.dueOn, -p.daysLeft);
  const paid = (from: string) => ['Pagado', `${short(from)} al ${short(p.dueOn!)}`] as [string, string];
  if (p.state === 'trial') {
    const trialEnd = p.trialEndsOn ?? p.dueOn;
    const total = dayNum(p.dueOn) - dayNum(today) + 1;
    const legend: [string, string][] = [['Prueba gratis', `hasta ${short(trialEnd)}`]];
    if (trialEnd < p.dueOn) legend.push(paid(addDays(trialEnd, 1)));
    return { trial: (dayNum(trialEnd) - dayNum(today) + 1) / total, now: 0, legend };
  }
  // shortcut: la API manda los últimos 12 pagos; si el vigente no está, la barra arranca hoy. Mandar periodFrom vigente si molesta.
  const start = p.payments.find((x) => x.periodFrom <= today && today < x.periodTo)?.periodFrom ?? today;
  const total = dayNum(p.dueOn) - dayNum(start) + 1;
  return {
    trial: 0,
    now: (dayNum(today) - dayNum(start)) / total,
    legend: [
      ['Pagado desde', short(start)],
      ['Vence', short(p.dueOn)],
    ],
  };
}

/** Texto corto del aviso del layout. */
export function attentionText(p: Pick<ClubPlan, 'state' | 'daysLeft'>): string {
  if (p.state === 'overdue') return 'Tu plan de Pelota Ya está vencido.';
  const what = p.state === 'trial' ? 'Tu prueba gratis' : 'Tu plan';
  if (p.daysLeft === 0) return `${what} vence hoy.`;
  return `${what} vence en ${days(p.daysLeft ?? 0)}.`;
}
