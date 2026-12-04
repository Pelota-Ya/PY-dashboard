import { describe, expect, it } from 'vitest';
import { pickClub } from './last-club';

const A = { id: 'a' };
const B = { id: 'b' };

describe('pickClub', () => {
  it('con un solo club entra directo, aunque el guardado sea otro', () => {
    expect(pickClub([A], null)).toBe('a');
    expect(pickClub([A], 'b')).toBe('a');
  });
  it('con varios vuelve al último usado', () => {
    expect(pickClub([A, B], 'b')).toBe('b');
  });
  it('con varios y sin último (o uno que ya no es suyo) lo deja elegir', () => {
    expect(pickClub([A, B], null)).toBeNull();
    expect(pickClub([A, B], 'c')).toBeNull();
  });
  it('sin clubes no elige nada', () => {
    expect(pickClub([], 'a')).toBeNull();
  });
});
