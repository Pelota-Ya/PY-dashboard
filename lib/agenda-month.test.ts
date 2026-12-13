import { describe, expect, it } from 'vitest';
import { monthCells, monthTitle, monthWeeks } from './agenda-month';
import type { AgendaMonth } from './types/panel';

const december = (over: Record<string, Partial<AgendaMonth['days'][number]>> = {}): AgendaMonth => ({
  month: '2026-12',
  timezone: 'America/Argentina/Buenos_Aires',
  days: Array.from({ length: 31 }, (_, i) => {
    const date = `2026-12-${String(i + 1).padStart(2, '0')}`;
    return { date, bookings: 0, free: 0, open: true, ...over[date] };
  }),
});

describe('monthCells', () => {
  it('semanas de lunes a domingo con relleno antes del 1 y después del 31', () => {
    // El 1/12/2026 es martes: un casillero vacío antes.
    const weeks = monthCells(december(), '2026-12-09');
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]?.date).toBe('2026-12-01');
    expect(weeks[4][3]?.date).toBe('2026-12-31');
    expect(weeks[4][4]).toBeNull();
  });

  it('un mes que arranca el lunes no tiene relleno adelante', () => {
    const feb: AgendaMonth = {
      month: '2027-02',
      timezone: 'America/Argentina/Buenos_Aires',
      days: Array.from({ length: 28 }, (_, i) => ({
        date: `2027-02-${String(i + 1).padStart(2, '0')}`,
        bookings: 0,
        free: 0,
        open: true,
      })),
    };
    const weeks = monthCells(feb, '2026-12-09');
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]?.day).toBe(1);
  });

  it('turnos y libres con la frase entera para el lector de pantalla', () => {
    const cells = monthCells(
      december({ '2026-12-10': { bookings: 8, free: 5 }, '2026-12-11': { bookings: 1, free: 1 } }),
      '2026-12-09',
    ).flat();
    expect(cells.find((c) => c?.date === '2026-12-10')).toMatchObject({
      bookings: 8,
      free: 5,
      label: 'jueves 10 de diciembre: 8 turnos y 5 libres',
    });
    expect(cells.find((c) => c?.date === '2026-12-11')?.label).toBe('viernes 11 de diciembre: 1 turno y 1 libre');
  });

  it('los días pasados solo cuentan turnos; hoy sí muestra libres', () => {
    const cells = monthCells(
      december({ '2026-12-08': { bookings: 3, free: 0 }, '2026-12-09': { bookings: 2, free: 4 } }),
      '2026-12-09',
    ).flat();
    expect(cells.find((c) => c?.date === '2026-12-08')).toMatchObject({ isPast: true, free: null });
    expect(cells.find((c) => c?.date === '2026-12-08')?.label).toMatch(/: 3 turnos$/);
    expect(cells.find((c) => c?.date === '2026-12-09')).toMatchObject({ isToday: true, free: 4 });
  });

  it('cerrado: sin canchas abiertas y sin turnos', () => {
    const cells = monthCells(
      december({ '2026-12-25': { open: false }, '2026-12-26': { open: false, bookings: 1 } }),
      '2026-12-09',
    ).flat();
    expect(cells.find((c) => c?.date === '2026-12-25')).toMatchObject({ closed: true });
    expect(cells.find((c) => c?.date === '2026-12-25')?.label).toMatch(/Cerrado$/);
    // Un turno cargado a mano un día sin horarios se sigue viendo.
    expect(cells.find((c) => c?.date === '2026-12-26')).toMatchObject({ closed: false, bookings: 1 });
  });
});

describe('monthTitle', () => {
  it('con mayúscula', () => {
    expect(monthTitle('2026-12')).toBe('Diciembre de 2026');
  });
});

describe('monthWeeks', () => {
  it('4, 5 o 6 filas según cómo caiga el 1', () => {
    expect(monthWeeks('2027-02')).toBe(4); // arranca lunes, 28 días
    expect(monthWeeks('2026-12')).toBe(5);
    expect(monthWeeks('2026-08')).toBe(6); // arranca sábado, 31 días
  });
});
