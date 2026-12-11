import { describe, expect, it } from 'vitest';
import { formatPhone } from './format';

describe('formatPhone', () => {
  it('separa la característica según su largo, como se escribe en cada lugar', () => {
    expect(formatPhone('+5491123456789')).toBe('11 2345-6789');
    expect(formatPhone('+5492215123456')).toBe('221 512-3456');
    expect(formatPhone('+5493414567890')).toBe('341 456-7890');
    expect(formatPhone('+5492477123456')).toBe('2477 12-3456');
  });

  it('un número que no es celular argentino queda tal cual', () => {
    expect(formatPhone('+59899123456')).toBe('+59899123456');
    expect(formatPhone('+541123456789')).toBe('+541123456789');
  });
});
