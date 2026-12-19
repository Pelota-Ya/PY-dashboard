import { describe, expect, it } from 'vitest';
import { isWholePhone, knownCustomerHint, matchByPhone } from './known-customer';

const juan = { id: 'c1', name: 'Juan Pérez', phone: '+5491123456789' };

describe('matchByPhone', () => {
  it('solo con el celular entero', () => {
    expect(isWholePhone('11 2345-678')).toBe(false);
    expect(isWholePhone('11 2345-6789')).toBe(true);
    expect(matchByPhone('11 2345-678', [juan])).toBeNull();
  });

  it('da lo mismo cómo se escribió el número', () => {
    for (const typed of ['11 2345-6789', '011 15-2345-6789', '+54 9 11 2345-6789', '1123456789'])
      expect(matchByPhone(typed, [juan])).toBe(juan);
  });

  it('nada si la búsqueda trae otro número, ninguno o varios', () => {
    expect(matchByPhone('11 2345-6780', [juan])).toBeNull();
    expect(matchByPhone('11 2345-6789', [])).toBeNull();
    expect(matchByPhone('11 2345-6789', [juan, { ...juan, id: 'c2' }])).toBeNull();
  });
});

describe('knownCustomerHint', () => {
  it('celular nuevo: nada', () => {
    expect(knownCustomerHint(null, 'Pedro')).toBeNull();
  });

  it('sin nombre escrito: se completa con el del cliente', () => {
    expect(knownCustomerHint(juan, '  ')).toEqual({ type: 'fill', name: 'Juan Pérez' });
  });

  it('el mismo nombre, aunque cambien mayúsculas, tildes o espacios: nada', () => {
    expect(knownCustomerHint(juan, 'juan  perez ')).toBeNull();
  });

  it('otro nombre: avisa de quién es el celular', () => {
    expect(knownCustomerHint(juan, 'Pedro')).toEqual({ type: 'differs', name: 'Juan Pérez' });
  });
});
