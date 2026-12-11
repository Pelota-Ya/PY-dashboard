import { describe, expect, it } from 'vitest';
import { staffSchema, toStaffInput } from './staff';

const error = (v: { name: string; email: string; phone: string }) => {
  const r = staffSchema.safeParse(v);
  return r.success ? null : r.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`);
};

describe('staffSchema', () => {
  it('acepta nombre, email y celular opcional', () => {
    expect(error({ name: 'Rita Gómez', email: 'rita@gmail.com', phone: '' })).toBeNull();
    expect(error({ name: 'Rita', email: 'rita@gmail.com', phone: '11 2345-6789' })).toBeNull();
  });

  it('rechaza nombre con números, email mal escrito y celular incompleto', () => {
    expect(error({ name: 'Rita 2', email: 'rita@', phone: '1234' })).toEqual([
      'name: Empezá con una letra. Solo letras, espacios, apóstrofo, punto o guion.',
      'email: Revisá el email.',
      'phone: Revisá el número: código de área y número, por ejemplo 11 2345-6789.',
    ]);
  });

  it('manda el email en minúsculas y no manda el celular vacío', () => {
    const v = staffSchema.parse({ name: ' Rita ', email: ' Rita@Gmail.com ', phone: '' });
    expect(toStaffInput(v)).toEqual({ name: 'Rita', email: 'rita@gmail.com' });
  });
});
