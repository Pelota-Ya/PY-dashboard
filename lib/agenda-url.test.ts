import { describe, expect, it } from 'vitest';
import { agendaHref, mondayOf, readDate, readRange, readRangeDate, stepRange, weekDates } from '@/lib/agenda-url';

const today = '2026-12-09'; // miércoles

describe('readRange', () => {
  it('sin vista o con una que no existe es el Día', () => {
    expect(readRange(null)).toBe('dia');
    expect(readRange('anio')).toBe('dia');
    expect(readRange('semana')).toBe('semana');
    expect(readRange('mes')).toBe('mes');
  });
});

describe('readDate', () => {
  it('una fecha rota o que no existe es como no tenerla', () => {
    expect(readDate('2027-02-28')).toBe('2027-02-28');
    expect(readDate('2027-02-31')).toBeNull();
    expect(readDate('mañana')).toBeNull();
    expect(readDate(null)).toBeNull();
  });
});

describe('readRangeDate', () => {
  it('deja una fecha válida dentro del año', () => {
    expect(readRangeDate('2027-03-01', today, 'semana')).toBe('2027-03-01');
  });
  it('una fecha rota, que no existe o fuera de lo que deja la API vuelve a hoy', () => {
    expect(readRangeDate(null, today, 'semana')).toBe(today);
    expect(readRangeDate('mañana', today, 'semana')).toBe(today);
    expect(readRangeDate('2027-02-31', today, 'semana')).toBe(today);
    expect(readRangeDate('2028-01-01', today, 'semana')).toBe(today);
    expect(readRangeDate('2025-12-01', today, 'semana')).toBe(today);
  });
  it('el Mes llega 12 meses para cada lado, como en la API', () => {
    // El 1/12/2025 está a más de 366 días, pero su mes es el de hace 12.
    expect(readRangeDate('2025-12-01', today, 'mes')).toBe('2025-12-01');
    expect(readRangeDate('2025-11-30', today, 'mes')).toBe(today);
    expect(readRangeDate('2027-12-31', today, 'mes')).toBe('2027-12-31');
    expect(readRangeDate('2028-01-01', '2026-12-31', 'mes')).toBe('2026-12-31');
  });
});

describe('mondayOf / weekDates', () => {
  it('la semana arranca el lunes, también si la fecha es domingo', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(mondayOf('2026-12-07')).toBe('2026-12-07');
  });
  it('cruza el cambio de mes y de año', () => {
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
    expect(weekDates('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });
});

describe('stepRange', () => {
  it('Día: un día para cada lado', () => {
    expect(stepRange('dia', '2026-12-31', 1, today)).toBe('2027-01-01');
  });
  it('Semana: de lunes a lunes', () => {
    expect(stepRange('semana', '2026-12-09', 1, today)).toBe('2026-12-14');
    expect(stepRange('semana', '2026-12-09', -1, today)).toBe('2026-11-30');
  });
  it('Mes: al día 1, sin saltearse febrero', () => {
    expect(stepRange('mes', '2027-01-31', 1, today)).toBe('2027-02-01');
    expect(stepRange('mes', '2026-12-09', -1, today)).toBe('2026-11-01');
  });
  it('frena donde la API ya no deja pedir', () => {
    expect(stepRange('mes', '2027-12-01', 1, today)).toBeNull();
    expect(stepRange('mes', '2026-01-15', -1, today)).toBe('2025-12-01');
    expect(stepRange('mes', '2025-12-15', -1, today)).toBeNull();
    // La semana del borde todavía se ve, pidiéndola por un día que la API acepta.
    expect(stepRange('semana', '2025-12-15', -1, today)).toBe('2025-12-08');
    expect(stepRange('semana', '2025-12-08', -1, today)).toBeNull();
  });
});

describe('agendaHref', () => {
  it('el Día va sin vista, y el de hoy sin nada', () => {
    expect(agendaHref('/c1/hoy', 'dia', '2026-12-10', today)).toBe('/c1/hoy?fecha=2026-12-10');
    expect(agendaHref('/c1/hoy', 'dia', today, today)).toBe('/c1/hoy');
    expect(agendaHref('/c1/hoy', 'mes', '2026-12-01', today)).toBe('/c1/hoy?vista=mes&fecha=2026-12-01');
    expect(agendaHref('/c1/hoy', 'semana', today, today)).toBe('/c1/hoy?vista=semana&fecha=2026-12-09');
  });
  it('la cancha va en la Semana y el Mes, no en el Día', () => {
    expect(agendaHref('/c1/hoy', 'semana', today, today, 'k2')).toBe('/c1/hoy?vista=semana&fecha=2026-12-09&cancha=k2');
    expect(agendaHref('/c1/hoy', 'mes', today, today, 'k2')).toBe('/c1/hoy?vista=mes&fecha=2026-12-09&cancha=k2');
    expect(agendaHref('/c1/hoy', 'dia', '2026-12-10', today, 'k2')).toBe('/c1/hoy?fecha=2026-12-10');
  });
});
