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
    expect(r.success ? [] : r.error.issues.map((i) => i.message)).toContain('Cargá un celular válido.');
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

describe('toApiInput', () => {
  it('convierte la hora local del club a ISO con offset', () => {
    const v = manualBookingSchema.parse(base);
    const input = toApiInput(v, TZ);
    expect(new Date(input.startsAt).toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(new Date(input.endsAt).toISOString()).toBe('2026-12-02T01:00:00.000Z');
    expect(input.startsAt).toMatch(/-03:00$/);
  });
});
