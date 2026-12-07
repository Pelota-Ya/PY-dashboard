import { describe, expect, it } from 'vitest';
import { gridHours, weekGrid } from '@/lib/recurring-week';

const h = (hours: number) => hours * 60;
const price = (dayOfWeek: number, from: number, to: number) => ({
  id: `${dayOfWeek}-${from}`,
  dayOfWeek,
  startMinute: from,
  endMinute: to,
  price: 30000,
});
const court = (priceRules: ReturnType<typeof price>[], slotMinutes = 60) => ({ id: 'c1', slotMinutes, priceRules });
const rule = (id: string, dayOfWeek: number, startMinute: number, durationMinutes = 60, courtId = 'c1') => ({
  id,
  courtId,
  dayOfWeek,
  startMinute,
  durationMinutes,
  label: null,
  customer: { id: 'x', name: `Equipo ${id}`, phone: '+5491100000000' },
});
const day = (grid: ReturnType<typeof weekGrid>, dayOfWeek: number) => grid.days.find((d) => d.dayOfWeek === dayOfWeek)!;

describe('weekGrid', () => {
  it('los días van de lunes a domingo', () => {
    expect(weekGrid(court([]), []).days.map((d) => d.label)).toEqual(['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']);
  });

  it('el martes 21:00 ocupa su hueco y el resto de los inicios del martes quedan libres', () => {
    const g = weekGrid(court([price(2, h(18), h(23))]), [rule('a', 2, h(21))]);
    const tue = day(g, 2);
    expect(tue.rules).toEqual([{ id: 'a', title: 'Equipo a', startMinute: h(21), durationMinutes: 60 }]);
    expect(tue.free).toEqual([h(18), h(19), h(20), h(22)]);
    expect([g.from, g.to]).toEqual([h(18), h(23)]);
  });

  it('un turno fijo de 90 minutos tapa los dos inicios que pisa', () => {
    const g = weekGrid(court([price(2, h(18), h(23))]), [rule('a', 2, h(19), 90)]);
    expect(day(g, 2).free).toEqual([h(18), h(21), h(22)]);
  });

  it('un turno fijo fuera de fila (21:30 en cancha de 60) tapa los dos inicios con los que se cruza', () => {
    const g = weekGrid(court([price(2, h(18), h(23))]), [rule('a', 2, h(21) + 30)]);
    expect(day(g, 2).free).toEqual([h(18), h(19), h(20)]);
  });

  it('solo cuenta los turnos fijos de esa cancha', () => {
    const g = weekGrid(court([price(2, h(18), h(20))]), [rule('a', 2, h(18), 60, 'otra')]);
    expect(day(g, 2).rules).toEqual([]);
    expect(day(g, 2).free).toEqual([h(18), h(19)]);
  });

  it('la siesta deja dos rangos abiertos y la grilla va de la apertura más temprana al cierre más tardío', () => {
    const g = weekGrid(court([price(6, h(8), h(13)), price(6, h(16), h(22)), price(1, h(17), h(23))]), []);
    expect(day(g, 6).open).toEqual([
      { from: h(8), to: h(13) },
      { from: h(16), to: h(22) },
    ]);
    expect([g.from, g.to]).toEqual([h(8), h(23)]);
    expect(day(g, 3).open).toEqual([]);
  });

  it('una franja que cruza la medianoche sigue al final del mismo día, sin estirar la grilla desde las 00:00', () => {
    const g = weekGrid(court([price(5, h(20), h(2)), price(6, h(9), h(23))]), []);
    expect(day(g, 5).open).toEqual([{ from: h(20), to: h(26) }]);
    expect(day(g, 6).open).toEqual([{ from: h(9), to: h(23) }]);
    expect([g.from, g.to]).toEqual([h(9), h(26)]);
  });

  it('sin horarios ni turnos fijos, la grilla queda vacía', () => {
    const g = weekGrid(court([]), []);
    expect([g.from, g.to]).toEqual([0, 0]);
    expect(gridHours(g)).toEqual([]);
  });
});

describe('gridHours', () => {
  it('una etiqueta por hora en punto', () => {
    expect(gridHours({ from: h(18), to: h(21) })).toEqual([h(18), h(19), h(20)]);
  });
});
