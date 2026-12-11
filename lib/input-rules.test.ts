import { describe, expect, it } from 'vitest';
import { cleanInput, isArPhone, PERSON_NAME } from './input-rules';

describe('cleanInput', () => {
  it('teléfono: saca letras y símbolos', () =>
    expect(cleanInput('telefono', 'abc 11 2345-6789!x')).toBe(' 11 2345-6789'));
  it('nombre: saca números y símbolos', () => expect(cleanInput('nombre', "José O'Brien 2!")).toBe("José O'Brien "));
  it('entero: solo dígitos', () => expect(cleanInput('entero', '1e-2.5')).toBe('125'));
  it('precio: dígitos, punto, coma, $ y espacios', () =>
    expect(cleanInput('precio', '$ 38.000,50a')).toBe('$ 38.000,50'));
  it('slug: minúsculas y guiones', () => expect(cleanInput('slug', 'Club La 17!')).toBe('club-la-17'));
});

describe('isArPhone', () => {
  it.each([
    '11 2345-6789',
    '011 15 2345-6789',
    '+54 9 11 2345-6789',
    '2477 15 123456',
    '(0221) 512-3456',
    '3416 123456',
  ])('acepta %s', (p) => expect(isArPhone(p)).toBe(true));
  it.each(['1234', '11 2345', '+598 99 123 456', '11 2345-67890123', ''])('rechaza %s', (p) =>
    expect(isArPhone(p)).toBe(false),
  );
});

describe('PERSON_NAME', () => {
  it('acepta nombres con tildes, apóstrofo y punto', () => expect(PERSON_NAME.test("María J. O'Brien")).toBe(true));
  it('rechaza números', () => expect(PERSON_NAME.test('Juan 2')).toBe(false));
});
