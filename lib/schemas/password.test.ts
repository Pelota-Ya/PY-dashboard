import { describe, expect, it } from 'vitest';
import { newPasswordSchema } from './password';

const error = (password: string, repeat: string) => {
  const r = newPasswordSchema.safeParse({ password, repeat });
  return r.success ? null : { path: r.error.issues[0].path[0], message: r.error.issues[0].message };
};

describe('newPasswordSchema', () => {
  it('acepta 8 caracteres o más, repetidos igual', () => {
    expect(error('ocho1234', 'ocho1234')).toBeNull();
  });

  it('pide al menos 8 caracteres (los mismos que exige la API)', () => {
    expect(error('siete12', 'siete12')).toEqual({
      path: 'password',
      message: 'Tiene que tener al menos 8 caracteres.',
    });
  });

  it('avisa en el segundo campo si no coinciden', () => {
    expect(error('ocho1234', 'ocho12345')).toEqual({ path: 'repeat', message: 'No coinciden. Escribila igual.' });
  });

  it('no deja pasar más de 72 bytes, como la API (la ñ ocupa 2)', () => {
    for (const long of ['a'.repeat(73), 'ñ'.repeat(37)]) expect(error(long, long)?.path).toBe('password');
    expect(error('ñ'.repeat(36), 'ñ'.repeat(36))).toBeNull();
  });
});
