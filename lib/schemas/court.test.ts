import { describe, expect, it } from 'vitest';
import type { PanelCourt } from '@/lib/types/panel';
import { courtSchema, groupRules, lastSlotEnd, toCourtForm, toCourtInput } from './court';

const rule = (dayOfWeek: number, startMinute: number, endMinute: number, price: number) => ({
  id: `${dayOfWeek}-${startMinute}`,
  dayOfWeek,
  startMinute,
  endMinute,
  price,
});
const court: PanelCourt = {
  id: 'c1',
  name: 'Cancha 1',
  description: null,
  sportCode: 'futbol5',
  slotMinutes: 60,
  autoStart: false,
  active: true,
  priceRules: [1, 2, 3, 4, 5].flatMap((d) => [rule(d, 540, 1080, 30000), rule(d, 1080, 60, 38000)]),
};
const valid = () => toCourtForm(court, undefined, 1);

describe('formulario de cancha', () => {
  it('agrupa las franjas por día como las dicta el club', () => {
    expect(groupRules(court.priceRules)).toEqual([
      { days: [1, 2, 3, 4, 5], from: '09:00', to: '18:00', price: '30000' },
      { days: [1, 2, 3, 4, 5], from: '18:00', to: '01:00', price: '38000' },
    ]);
  });

  it('ida y vuelta: lo que se carga es lo que manda a la API', () => {
    const v = courtSchema.parse(valid());
    expect(toCourtInput(v).schedule).toEqual([
      { days: [1, 2, 3, 4, 5], startMinute: 540, endMinute: 1080, price: 30000 },
      { days: [1, 2, 3, 4, 5], startMinute: 1080, endMinute: 60, price: 38000 },
    ]);
  });

  it('cerrar a las 00:00 se manda como 1440', () => {
    const f = { ...valid(), schedule: [{ days: [6], from: '18:00', to: '00:00', price: '1' }] };
    expect(toCourtInput(courtSchema.parse(f)).schedule[0].endMinute).toBe(1440);
  });

  it('acepta el precio con puntos y $, rechaza centavos', () => {
    const withPrice = (price: string) => ({ ...valid(), schedule: [{ ...valid().schedule[0], price }] });
    expect(courtSchema.parse(withPrice('$ 38.000')).schedule[0].price).toBe(38000);
    expect(courtSchema.safeParse(withPrice('38000,50')).success).toBe(false);
    expect(courtSchema.safeParse(withPrice('')).success).toBe(false);
  });

  it('marca el horario que se pisa', () => {
    const f = { ...valid(), schedule: [...valid().schedule, { days: [1], from: '20:00', to: '22:00', price: '1' }] };
    const r = courtSchema.safeParse(f);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ['schedule', 2, 'days'] });
  });

  it('una cancha nueva copia horarios y precios de la última', () => {
    const f = toCourtForm(undefined, court, 1);
    expect(f).toMatchObject({ name: 'Cancha 2', sportCode: 'futbol5', active: true });
    expect(f.schedule).toHaveLength(2);
  });

  it('avisa si el último turno no llega al cierre', () => {
    expect(lastSlotEnd('18:00', '23:00', 90)).toBe('22:30');
    expect(lastSlotEnd('18:00', '00:00', 60)).toBeNull();
  });
});
