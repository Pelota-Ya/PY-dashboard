import { describe, expect, it } from 'vitest';
import { fitDraft } from '@/lib/draft';

const saved = { courtId: 'c1', time: '21:00', durationMinutes: 60, customerName: 'Juan', startsOn: '2026-12-01' };
const courts = (...ids: string[]) => ids.map((id) => ({ id, slotMinutes: id === 'p' ? 90 : 60 }));

describe('fitDraft', () => {
  it('sin cambios, devuelve lo guardado', () => {
    expect(fitDraft(saved, { courts: courts('c1', 'c2') })).toEqual(saved);
  });

  it('el hueco tocado manda sobre la cancha y la hora, y se queda el cliente', () => {
    expect(fitDraft(saved, { slot: { courtId: 'c2', time: '18:00' }, courts: courts('c1', 'c2') })).toMatchObject({
      courtId: 'c2',
      time: '18:00',
      customerName: 'Juan',
    });
  });

  it('si la cancha ya no existe, pasa a la primera y vacía la hora', () => {
    expect(fitDraft(saved, { courts: courts('c2', 'c3') })).toMatchObject({ courtId: 'c2', time: '' });
    expect(fitDraft(saved, { courts: [] })).toMatchObject({ courtId: '', time: '' });
  });

  it('un turno fijo que empezaba en un día pasado empieza hoy', () => {
    expect(fitDraft(saved, { courts: courts('c1'), today: '2026-12-08' }).startsOn).toBe('2026-12-08');
    expect(fitDraft(saved, { courts: courts('c1'), today: '2026-11-30' }).startsOn).toBe('2026-12-01');
  });

  it('la duración se ajusta a la cancha: 90 de pádel no pasa a una cancha de 60', () => {
    const padel = { ...saved, courtId: 'p', durationMinutes: 90 };
    expect(fitDraft(padel, { slot: { courtId: 'c1' }, courts: courts('c1', 'p') }).durationMinutes).toBe(60);
    expect(fitDraft({ ...saved, durationMinutes: 120 }, { courts: courts('c1') }).durationMinutes).toBe(120);
  });
});
