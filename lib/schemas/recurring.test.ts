import { describe, expect, it } from 'vitest';
import { recurringToForm, schedulePatch } from '@/lib/schemas/recurring';
import type { RecurringBooking } from '@/lib/types/panel';

const rule = {
  courtId: 'c1',
  dayOfWeek: 1,
  startMinute: 1260,
  durationMinutes: 60,
  weeksOfMonth: [1, 2, 3, 4, 5],
  customer: { id: 'x', name: 'Juan', phone: '+5491155551234' },
  label: null,
  price: null,
} as RecurringBooking;
const form = recurringToForm(rule, '2026-12-15');

describe('schedulePatch', () => {
  it('sin cambiar el horario no hay nada para previsualizar (aunque cambie el cliente)', () => {
    expect(schedulePatch(rule, form)).toBeNull();
    expect(schedulePatch(rule, { ...form, weeksOfMonth: [5, 4, 3, 2, 1] })).toBeNull();
  });

  it('con otra hora u otras semanas, el horario completo', () => {
    expect(schedulePatch(rule, { ...form, time: '22:00', weeksOfMonth: [2, 1] })).toEqual({
      courtId: 'c1',
      dayOfWeek: 1,
      startMinute: 1320,
      durationMinutes: 60,
      weeksOfMonth: [1, 2],
    });
  });

  it('si falta elegir la hora o las semanas, espera', () => {
    expect(schedulePatch(rule, { ...form, dayOfWeek: 2, time: '' })).toBeNull();
    expect(schedulePatch(rule, { ...form, weeksOfMonth: [] })).toBeNull();
  });
});
