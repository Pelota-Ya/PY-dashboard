import { plural } from '@/lib/agenda';
import type { ClubStats, StatsHeatCell, StatsPeriod } from '@/lib/types/panel';

export const PERIODS: { value: StatsPeriod; label: string; short: string }[] = [
  { value: 'last_4_weeks', label: 'Últimas 4 semanas', short: '4 semanas' },
  { value: 'this_month', label: 'Este mes', short: 'Este mes' },
  { value: 'last_month', label: 'Mes pasado', short: 'Mes pasado' },
];

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const WEEKDAY_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** Lunes primero, como la agenda. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const month = (date: string) => Number(date.slice(5, 7)) - 1;

/** Contra qué se compara, para "▲ 2 pts vs octubre". */
export function compareLabel(s: Pick<ClubStats, 'period' | 'previous'>): string {
  if (s.period === 'last_4_weeks') return 'las 4 anteriores';
  if (s.period === 'last_month') return MONTHS_LONG[month(s.previous.from)];
  return `${MONTHS_LONG[month(s.previous.from)]} (mismos días)`;
}

export type Tone = 'good' | 'bad' | 'same';

/**
 * Variación contra el período anterior.
 * kind: 'pts' para porcentajes (44% → 46% = 2 pts), 'pct' variación relativa, 'abs' diferencia en unidades.
 * badWhenUp: subir es malo (faltazos).
 */
export function delta(cur: number, prev: number, kind: 'pts' | 'pct' | 'abs', badWhenUp = false) {
  const raw =
    kind === 'pts' ? (cur - prev) * 100 : kind === 'pct' ? (prev ? ((cur - prev) / prev) * 100 : null) : cur - prev;
  if (raw === null) return null; // sin base para comparar (antes era 0)
  const value = Math.round(raw);
  const unit = kind === 'pts' ? ' pts' : kind === 'pct' ? '%' : '';
  const tone: Tone = value === 0 ? 'same' : value > 0 !== badWhenUp ? 'good' : 'bad';
  return { value, tone, text: value === 0 ? 'Igual' : `${Math.abs(value)}${unit}` };
}

/** "$22,9 M" para los números grandes; menos de un millón, el precio entero. */
export function formatMoneyShort(n: number, full: (n: number) => string): string {
  if (n < 1_000_000) return full(n);
  // Espacio duro: "$22,9 M" no se parte en dos renglones.
  return `$${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}\u00a0M`;
}

export function formatPercent(r: number): string {
  return `${Math.round(r * 100)}%`;
}

/** "1–7 nov"; si la semana no está completa, "29–30 nov (2 días)" o "12 dic (1 día)". */
export function weekLabel(w: { from: string; to: string }): string {
  const days = Math.round((Date.parse(`${w.to}T00:00:00Z`) - Date.parse(`${w.from}T00:00:00Z`)) / 86_400_000) + 1;
  const a = Number(w.from.slice(8));
  const b = Number(w.to.slice(8));
  const range =
    w.from === w.to
      ? `${a} ${MONTHS[month(w.to)]}`
      : month(w.from) === month(w.to)
        ? `${a}–${b} ${MONTHS[month(w.to)]}`
        : `${a} ${MONTHS[month(w.from)]}–${b} ${MONTHS[month(w.to)]}`;
  return days < 7 ? `${range} (${days} ${plural(days, 'día', 'días')})` : range;
}

/** Cada reserva que entra sola por el link es una charla de WhatsApp que el club no tuvo (calculamos 4 minutos). */
export const MINUTES_PER_WHATSAPP = 4;

/** "25 horas"; menos de una hora, en minutos (un club nuevo no ve "0 horas"). */
export function timeSaved(webBookings: number): string {
  const min = webBookings * MINUTES_PER_WHATSAPP;
  if (min < 60) return `${min} ${plural(min, 'minuto', 'minutos')}`;
  const h = Math.round(min / 60);
  return `${h} ${plural(h, 'hora', 'horas')}`;
}

/** Grilla día × hora del mapa de calor: las horas van de la primera a la última con turnos. */
export function heatGrid(cells: StatsHeatCell[]) {
  const open = cells.filter((c) => c.openSlots > 0);
  if (!open.length) return { hours: [], rows: [] };
  const first = Math.min(...open.map((c) => c.hour));
  const last = Math.max(...open.map((c) => c.hour));
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const byKey = new Map(open.map((c) => [`${c.dayOfWeek}-${c.hour}`, c]));
  return {
    hours,
    rows: WEEK_ORDER.map((dayOfWeek) => ({
      dayOfWeek,
      cells: hours.map((hour) => byKey.get(`${dayOfWeek}-${hour}`) ?? null),
    })),
  };
}

/** Escala de un solo verde, de vacío a lleno (7 pasos): tokens --heat-0…6 de globals.css. */
export const HEAT_RAMP = Array.from({ length: 7 }, (_, i) => `var(--heat-${i})`);

const heatStep = (occupancy: number) =>
  Math.min(HEAT_RAMP.length - 1, Math.floor(occupancy * (HEAT_RAMP.length - 0.01)));

export function heatColor(occupancy: number): string {
  return HEAT_RAMP[heatStep(occupancy)];
}

/** Del paso 5 en adelante el fondo es oscuro: el texto va en blanco (en el 4 el blanco no llega a 4,5:1). */
export function heatIsDark(occupancy: number): boolean {
  return heatStep(occupancy) >= 5;
}

/** Hora de la jornada: 24, 25… es la madrugada de una franja nocturna ("00:00", "01:00"). */
export function hourLabel(h: number): string {
  return `${String(h % 24).padStart(2, '0')}:00`;
}
