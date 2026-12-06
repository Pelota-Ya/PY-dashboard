import { describe, expect, it } from 'vitest';
import { webBookingsSchema } from './web-bookings';

const ok = {
  maxActiveNew: 2,
  maxActiveKnown: 7,
  requireApprovalForNew: false,
  burstThreshold: 4,
  burstWindowMinutes: 30,
  playersChooseCourt: false,
};

describe('webBookingsSchema', () => {
  it('acepta los valores por defecto (y números escritos como texto)', () => {
    expect(webBookingsSchema.parse({ ...ok, maxActiveNew: '3' }).maxActiveNew).toBe(3);
  });

  it('el tope de nuevos no puede superar al de conocidos', () => {
    const r = webBookingsSchema.safeParse({ ...ok, maxActiveNew: 8 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ['maxActiveNew'] });
  });

  it('respeta los rangos de la API', () => {
    expect(webBookingsSchema.safeParse({ ...ok, maxActiveNew: 0 }).success).toBe(false);
    expect(webBookingsSchema.safeParse({ ...ok, burstThreshold: 1 }).success).toBe(false);
    expect(webBookingsSchema.safeParse({ ...ok, burstWindowMinutes: 300 }).success).toBe(false);
    expect(webBookingsSchema.safeParse({ ...ok, maxActiveKnown: 2.5 }).success).toBe(false);
  });
});
