import { expect, it } from 'vitest';
import { addMonths, monthLabel, monthOf } from '@/lib/month';

it('addMonths cruza el año para los dos lados', () => {
  expect([addMonths('2026-12', 1), addMonths('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
});

it('monthLabel y monthOf', () => {
  expect(monthLabel('2026-12')).toBe('diciembre de 2026');
  expect(monthOf('2026-12-09')).toBe('2026-12');
});
