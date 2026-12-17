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
const rule = (
  id: string,
  dayOfWeek: number,
  startMinute: number,
  durationMinutes = 60,
  courtId = 'c1',
  weeksOfMonth = [1, 2, 3, 4, 5],
) => ({
  id,
  courtId,
  dayOfWeek,
  startMinute,
  durationMinutes,
  weeksOfMonth,
  startsOn: '2026-03-01',
  endsOn: null as string | null,
  label: null,
  customer: { id: 'x', name: `Equipo ${id}`, phone: '+5491100000000' },
});
const TODAY = '2026-12-15';
const grid = (c: Parameters<typeof weekGrid>[0], rules: Parameters<typeof weekGrid>[1]) => weekGrid(c, rules, TODAY);
const day = (grid: ReturnType<typeof weekGrid>, dayOfWeek: number) => grid.days.find((d) => d.dayOfWeek === dayOfWeek)!;

describe('weekGrid', () => {
  it('los días van de lunes a domingo', () => {
    expect(grid(court([]), []).days.map((d) => d.label)).toEqual(['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']);
  });

  it('el martes 21:00 ocupa su hueco y el resto de los inicios del martes quedan libres', () => {
    const g = grid(court([price(2, h(18), h(23))]), [rule('a', 2, h(21))]);
    const tue = day(g, 2);
    expect(tue.rules).toEqual([
      {
        id: 'a',
        title: 'Equipo a',
        startMinute: h(21),
        durationMinutes: 60,
        weeks: null,
        period: null,
        top: h(21),
        height: 60,
        shifted: false,
      },
    ]);
    expect(tue.free).toEqual([h(18), h(19), h(20), h(22)]);
    expect([g.from, g.to]).toEqual([h(18), h(23)]);
  });

  it('un turno fijo de 90 minutos tapa los dos inicios que pisa', () => {
    const g = grid(court([price(2, h(18), h(23))]), [rule('a', 2, h(19), 90)]);
    expect(day(g, 2).free).toEqual([h(18), h(21), h(22)]);
  });

  it('un turno fijo fuera de fila (21:30 en cancha de 60) tapa los dos inicios con los que se cruza', () => {
    const g = grid(court([price(2, h(18), h(23))]), [rule('a', 2, h(21) + 30)]);
    expect(day(g, 2).free).toEqual([h(18), h(19), h(20)]);
  });

  it('dos turnos del mismo horario en semanas distintas se apilan, con sus semanas', () => {
    const g = grid(court([price(2, h(18), h(23))]), [
      rule('b', 2, h(21), 60, 'c1', [3, 4, 5]),
      rule('a', 2, h(21), 60, 'c1', [1, 2]),
    ]);
    expect(day(g, 2).rules.map((r) => [r.id, r.weeks, r.top, r.height, r.shifted])).toEqual([
      ['a', '1º y 2º', h(21), 30, false],
      ['b', '3º, 4º y 5º', h(21) + 30, 30, false],
    ]);
  });

  it('con distinto largo se reparten toda la franja sin taparse, y avisan que su hora hay que escribirla', () => {
    const g = grid(court([price(2, h(18), h(23))]), [
      rule('a', 2, h(20), 60, 'c1', [1, 2]),
      rule('b', 2, h(20), 120, 'c1', [3, 4, 5]),
      rule('c', 2, h(21), 60, 'c1', [1, 2]),
    ]);
    expect(day(g, 2).rules.map((r) => [r.id, r.top, r.height, r.shifted])).toEqual([
      ['a', h(20), 40, true],
      ['b', h(20) + 40, 40, true],
      ['c', h(20) + 80, 40, true],
    ]);
  });

  it('un turno fijo que cambia más adelante dice hasta cuándo va uno y desde cuándo el otro', () => {
    const g = grid(court([price(2, h(18), h(23))]), [
      { ...rule('b', 2, h(21), 60), startsOn: '2027-01-05' },
      { ...rule('a', 2, h(21), 60), endsOn: '2027-01-04' },
    ]);
    expect(day(g, 2).rules.map((r) => [r.id, r.period])).toEqual([
      ['a', 'hasta el mar 29/12'],
      ['b', 'desde el mar 5/1'],
    ]);
  });

  it('solo cuenta los turnos fijos de esa cancha', () => {
    const g = grid(court([price(2, h(18), h(20))]), [rule('a', 2, h(18), 60, 'otra')]);
    expect(day(g, 2).rules).toEqual([]);
    expect(day(g, 2).free).toEqual([h(18), h(19)]);
  });

  it('la siesta deja dos rangos abiertos y la grilla va de la apertura más temprana al cierre más tardío', () => {
    const g = grid(court([price(6, h(8), h(13)), price(6, h(16), h(22)), price(1, h(17), h(23))]), []);
    expect(day(g, 6).open).toEqual([
      { from: h(8), to: h(13) },
      { from: h(16), to: h(22) },
    ]);
    expect([g.from, g.to]).toEqual([h(8), h(23)]);
    expect(day(g, 3).open).toEqual([]);
  });

  it('una franja que cruza la medianoche sigue al final del mismo día, sin estirar la grilla desde las 00:00', () => {
    const g = grid(court([price(5, h(20), h(2)), price(6, h(9), h(23))]), []);
    expect(day(g, 5).open).toEqual([{ from: h(20), to: h(26) }]);
    expect(day(g, 6).open).toEqual([{ from: h(9), to: h(23) }]);
    expect([g.from, g.to]).toEqual([h(9), h(26)]);
  });

  it('las horas en que no abre ningún día se juntan en un rango cerrado', () => {
    // Sábado de 8 a 13 y de 16 a 22, lunes de 17 a 23: de 13 a 16 no abre nadie (de 16 a 17 abre el sábado).
    const g = grid(court([price(6, h(8), h(13)), price(6, h(16), h(22)), price(1, h(17), h(23))]), []);
    expect(g.gaps).toEqual([{ from: h(13), to: h(16) }]);
  });

  it('un turno fijo fuera de horario no queda adentro de un rango cerrado', () => {
    const g = grid(court([price(1, h(8), h(10)), price(1, h(18), h(20))]), [rule('raro', 2, h(12))]);
    expect(g.gaps).toEqual([
      { from: h(10), to: h(12) },
      { from: h(13), to: h(18) },
    ]);
  });

  it('una hora a medias abierta no se achica', () => {
    const g = grid(court([price(1, h(8), h(10) + 30), price(1, h(12), h(14))]), []);
    expect(g.gaps).toEqual([{ from: h(11), to: h(12) }]);
  });

  it('sin horarios ni turnos fijos, la grilla queda vacía', () => {
    const g = grid(court([]), []);
    expect([g.from, g.to]).toEqual([0, 0]);
    expect(g.gaps).toEqual([]);
    expect(gridHours(g)).toEqual([]);
  });
});

describe('weekGridHours', () => {
  it('una etiqueta por hora en punto', () => {
    expect(gridHours({ from: h(18), to: h(21) })).toEqual([h(18), h(19), h(20)]);
  });
});
