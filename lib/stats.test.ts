import { describe, expect, it } from 'vitest';
import type { StatsHeatCell } from '@/lib/types/panel';
import {
  compareLabel,
  delta,
  formatMoneyShort,
  heatColor,
  heatGrid,
  HEAT_RAMP,
  hourLabel,
  timeSaved,
  weekLabel,
} from './stats';

const cell = (dayOfWeek: number, hour: number, openSlots = 4, bookedSlots = 2): StatsHeatCell => ({
  dayOfWeek,
  hour,
  openSlots,
  bookedSlots,
  occupancy: openSlots ? bookedSlots / openSlots : null,
  income: 0,
  noShows: 0,
  web: 0,
  manual: 0,
  recurring: 0,
});
const prev = (from: string) => ({ from }) as never;

describe('delta', () => {
  it('porcentajes en puntos', () => {
    expect(delta(0.46, 0.44, 'pts')).toEqual({ value: 2, tone: 'good', text: '2 pts' });
  });
  it('variación relativa', () => {
    expect(delta(90, 100, 'pct')).toEqual({ value: -10, tone: 'bad', text: '10%' });
  });
  it('faltazos: subir es malo', () => {
    expect(delta(9, 4, 'abs', true)).toEqual({ value: 5, tone: 'bad', text: '5' });
    expect(delta(2, 4, 'abs', true)?.tone).toBe('good');
  });
  it('igual', () => {
    expect(delta(3, 3, 'abs')).toEqual({ value: 0, tone: 'same', text: 'Igual' });
  });
  it('sin base para una variación relativa: no hay comparación', () => {
    expect(delta(5, 0, 'pct')).toBeNull();
  });
});

describe('compareLabel', () => {
  it('por período', () => {
    expect(compareLabel({ period: 'last_4_weeks', previous: prev('2026-10-08') })).toBe('las 4 anteriores');
    expect(compareLabel({ period: 'last_month', previous: prev('2026-10-01') })).toBe('octubre');
    expect(compareLabel({ period: 'this_month', previous: prev('2026-11-01') })).toBe('noviembre (mismos días)');
  });
});

describe('weekLabel', () => {
  it('semana completa, partida y entre meses', () => {
    expect(weekLabel({ from: '2026-11-01', to: '2026-11-07' })).toBe('1–7 nov');
    expect(weekLabel({ from: '2026-11-29', to: '2026-11-30' })).toBe('29–30 nov (2 días)');
    expect(weekLabel({ from: '2026-11-26', to: '2026-12-02' })).toBe('26 nov–2 dic');
    expect(weekLabel({ from: '2026-12-12', to: '2026-12-12' })).toBe('12 dic (1 día)');
  });
});

describe('heatGrid', () => {
  it('horas de la primera a la última con turnos, lunes primero, huecos en null', () => {
    const g = heatGrid([cell(2, 21), cell(0, 9), cell(2, 3, 0, 0)]);
    expect(g.hours[0]).toBe(9);
    expect(g.hours.at(-1)).toBe(21);
    expect(g.rows.map((r) => r.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(g.rows[1].cells.at(-1)?.hour).toBe(21);
    expect(g.rows[0].cells[0]).toBeNull();
  });
  it('sin turnos: vacío', () => {
    expect(heatGrid([])).toEqual({ hours: [], rows: [] });
  });
});

describe('formatos', () => {
  const full = (n: number) => `$${n}`;
  it('plata corta desde el millón', () => {
    expect(formatMoneyShort(22_940_000, full)).toBe('$22,9\u00a0M');
    expect(formatMoneyShort(956_000, full)).toBe('$956000');
  });
  it('tiempo de WhatsApp ahorrado', () => {
    expect(timeSaved(5)).toBe('20 minutos');
    expect(timeSaved(15)).toBe('1 hora');
    expect(timeSaved(377)).toBe('25 horas');
  });
  it('hora de la jornada: la madrugada vuelve a 00, 01', () => {
    expect(hourLabel(9)).toBe('09:00');
    expect(hourLabel(25)).toBe('01:00');
  });
  it('color: 0% el más claro, 100% el más oscuro', () => {
    expect(heatColor(0)).toBe(HEAT_RAMP[0]);
    expect(heatColor(1)).toBe(HEAT_RAMP[6]);
  });
});
