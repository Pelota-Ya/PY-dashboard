import { describe, expect, it } from 'vitest';
import { customerStats } from './customers';

describe('customerStats', () => {
  it('nombra solo lo que tiene, en singular o plural', () => {
    expect(customerStats({ played: 3, upcoming: 1, noShows: 1 })).toBe('3 jugados · 1 próximo · 1 faltazo');
    expect(customerStats({ played: 1, upcoming: 0, noShows: 2 })).toBe('1 jugado · 2 faltazos');
  });

  it('sin turnos dice que todavía no jugó', () => {
    expect(customerStats({ played: 0, upcoming: 0, noShows: 0 })).toBe('Todavía no jugó');
  });
});
