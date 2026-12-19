import { describe, expect, it } from 'vitest';
import { blockSummary, confirmLabel, coveredLine, dayRange, toggleCourt } from '@/lib/block-range';
import { blockRangeSchema, toBlockRangeInput } from '@/lib/schemas/block-range';

describe('dayRange y blockSummary', () => {
  it('un día o un rango', () => {
    expect(dayRange('2026-12-19', '2026-12-19')).toBe('sáb 19/12');
    expect(dayRange('2026-12-19', '2026-12-21')).toBe('sáb 19/12 al lun 21/12');
  });

  it('todas las canchas, todo el día', () => {
    expect(
      blockSummary({ courts: 4, totalCourts: 4, fromDate: '2026-12-19', toDate: '2026-12-21', allDay: true }),
    ).toBe('Todas las canchas · sáb 19/12 al lun 21/12 · todo el día');
  });

  it('algunas canchas con horario', () => {
    expect(
      blockSummary({
        courts: 1,
        totalCourts: 3,
        fromDate: '2026-12-01',
        toDate: '2026-12-01',
        allDay: false,
        startTime: '18:00',
        endTime: '23:00',
      }),
    ).toBe('1 cancha · mar 1/12 · de 18:00 a 23:00');
  });

  it('si termina a las 00:00 dice "hasta la medianoche" (no "a 00:00")', () => {
    const base = { courts: 2, totalCourts: 3, fromDate: '2026-12-01', toDate: '2026-12-01', allDay: false };
    expect(blockSummary({ ...base, startTime: '09:00', endTime: '00:00' })).toBe(
      '2 canchas · mar 1/12 · de 09:00 hasta la medianoche',
    );
    // Empezar a las 00:00 sí se entiende: la madrugada de ese día.
    expect(blockSummary({ ...base, startTime: '00:00', endTime: '06:00' })).toBe(
      '2 canchas · mar 1/12 · de 00:00 a 06:00',
    );
  });
});

describe('confirmLabel', () => {
  it('dice cuántos turnos se cancelan', () => {
    expect(confirmLabel(0)).toBe('Bloquear');
    expect(confirmLabel(1)).toBe('Bloquear y cancelar 1 turno');
    expect(confirmLabel(6)).toBe('Bloquear y cancelar 6 turnos');
  });
});

describe('toggleCourt', () => {
  it('agrega y saca', () => {
    expect(toggleCourt(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleCourt(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('blockRangeSchema', () => {
  const base = { courtIds: ['c1'], fromDate: '2026-12-19', toDate: '2026-12-19', allDay: true, reason: 'Lluvia' };
  const issues = (v: object) =>
    blockRangeSchema.safeParse({ ...base, ...v }).error?.issues.map((i) => `${String(i.path[0])}: ${i.message}`) ?? [];

  it('todo el día no pide horario', () => {
    expect(issues({})).toEqual([]);
    expect(toBlockRangeInput(blockRangeSchema.parse(base))).toEqual(base);
  });

  it('pide canchas, motivo y un rango en orden', () => {
    expect(issues({ courtIds: [] })).toEqual(['courtIds: Elegí al menos una cancha.']);
    expect(issues({ reason: ' ' })).toEqual(['reason: Contá el motivo.']);
    expect(issues({ toDate: '2026-12-18' })).toEqual(['toDate: Tiene que ser el mismo día o después de "Desde".']);
    expect(issues({ toDate: '2027-02-28' })).toEqual(['toDate: Hasta 62 días por vez.']);
  });

  it('con horario pide desde y hasta distintos (puede cruzar la medianoche)', () => {
    expect(issues({ allDay: false })).toEqual(['startTime: Elegí desde qué hora.', 'endTime: Elegí hasta qué hora.']);
    expect(issues({ allDay: false, startTime: '18:00', endTime: '18:00' })).toEqual([
      'endTime: Tiene que ser distinta de "Desde".',
    ]);
    expect(issues({ allDay: false, startTime: '18:07', endTime: '23:00' })).toEqual([
      'startTime: En punto, y cuarto, y media o menos cuarto.',
    ]);
    const night = { allDay: false, startTime: '22:00', endTime: '02:00' };
    expect(issues(night)).toEqual([]);
    expect(toBlockRangeInput(blockRangeSchema.parse({ ...base, ...night }))).toMatchObject(night);
  });
});

it('coveredLine: nombre del turno fijo (o del cliente), hora, cancha y fechas tapadas', () => {
  const r = {
    recurringBookingId: 'r1',
    courtId: 'c1',
    label: 'Los del laburo',
    customerName: 'Juan Pérez',
    startMinute: 21 * 60,
    durationMinutes: 60,
    dates: ['2026-12-19'],
  };
  expect(coveredLine(r, 'Cancha 1')).toBe('Los del laburo · 21:00 a 22:00 · Cancha 1 · sáb 19/12');
  expect(coveredLine({ ...r, label: null, dates: ['2026-12-19', '2026-12-26'] }, 'Cancha 1')).toBe(
    'Juan Pérez · 21:00 a 22:00 · Cancha 1 · 2 fechas desde el sáb 19/12',
  );
});
