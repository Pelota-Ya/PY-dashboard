import { describe, expect, it } from 'vitest';
import { manualBookingSchema, toApiInput } from './booking';

const TZ = 'America/Argentina/Buenos_Aires';
const base = {
  kind: 'booking',
  courtId: 'c1',
  date: '2026-12-01',
  time: '21:00',
  durationMinutes: 60,
  customerName: 'Rodrigo Sosa',
  customerPhone: '11 4444-9876',
  price: 38000,
};

describe('manualBookingSchema', () => {
  it('acepta un turno completo', () => expect(manualBookingSchema.safeParse(base).success).toBe(true));
  it('un turno sin teléfono pide el celular', () => {
    const r = manualBookingSchema.safeParse({ ...base, customerPhone: '' });
    expect(r.success ? [] : r.error.issues.map((i) => i.message)).toContain('Cargá el celular.');
  });
  it('rechaza un celular corto y un nombre con números', () => {
    const r = manualBookingSchema.safeParse({ ...base, customerPhone: '11 2345', customerName: 'Juan 2' });
    expect(r.success ? [] : r.error.issues.map((i) => i.path[0])).toEqual(['customerName', 'customerPhone']);
  });
  it('un bloqueo no pide cliente pero sí motivo', () => {
    const r = manualBookingSchema.safeParse({
      kind: 'block',
      courtId: 'c1',
      date: '2026-12-01',
      time: '20:00',
      durationMinutes: 120,
    });
    expect(r.success ? [] : r.error.issues.map((i) => i.path[0])).toEqual(['blockReason']);
  });
  it('rechaza duraciones que no son múltiplo de 15', () => {
    expect(manualBookingSchema.safeParse({ ...base, durationMinutes: 50 }).success).toBe(false);
  });
});

describe('precio del turno manual', () => {
  const price = (v: unknown) => manualBookingSchema.safeParse({ ...base, price: v });
  const message = (v: unknown) => {
    const r = price(v);
    return r.success ? null : r.error.issues.find((i) => i.path[0] === 'price')?.message;
  };

  it('acepta el punto de miles y el $: "38.000" son $38.000, no $38', () => {
    expect(manualBookingSchema.parse({ ...base, price: '38.000' }).price).toBe(38000);
    expect(manualBookingSchema.parse({ ...base, price: '$ 38.000' }).price).toBe(38000);
    expect(manualBookingSchema.parse({ ...base, price: '38000' }).price).toBe(38000);
    expect(manualBookingSchema.parse({ ...base, price: 38000 }).price).toBe(38000);
  });

  it('vacío no manda precio (la API usa el de la franja); $0 sí es un precio', () => {
    expect(manualBookingSchema.parse({ ...base, price: '' }).price).toBeUndefined();
    expect(manualBookingSchema.parse({ ...base, price: undefined }).price).toBeUndefined();
    expect(manualBookingSchema.parse({ ...base, price: '0' }).price).toBe(0);
  });

  it('rechaza negativos, letras y centavos con un mensaje claro', () => {
    expect(message('-500')).toBe('Escribí el precio en números (ej. 38.000).');
    expect(message('abc')).toBe('Escribí el precio en números (ej. 38.000).');
    expect(message('38000,50')).toBe('Sin centavos: el precio va en pesos enteros.');
  });

  it('tiene un tope', () => {
    expect(message('100.000.001')).toBe('Hasta $100.000.000.');
  });
});

describe('toApiInput', () => {
  it('convierte la hora local del club a ISO con offset', () => {
    const v = manualBookingSchema.parse(base);
    const input = toApiInput(v, TZ);
    expect(new Date(input.startsAt).toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(new Date(input.endsAt).toISOString()).toBe('2026-12-02T01:00:00.000Z');
    expect(input.startsAt).toMatch(/-03:00$/);
  });
});
