import { describe, expect, it } from 'vitest';
import { closedGaps, gridY, visibleHours } from '@/lib/time-grid';

const h = (hours: number) => hours * 60;

describe('closedGaps', () => {
  it('junta las horas seguidas sin nada y deja las ocupadas', () => {
    expect(
      closedGaps({ from: h(8), to: h(23) }, [
        { from: h(8), to: h(12) },
        { from: h(15), to: h(16) },
        { from: h(18), to: h(23) },
      ]),
    ).toEqual([
      { from: h(12), to: h(15) },
      { from: h(16), to: h(18) },
    ]);
  });

  it('sin huecos, nada', () => {
    expect(closedGaps({ from: h(8), to: h(10) }, [{ from: h(8), to: h(10) }])).toEqual([]);
  });
});

describe('gridY', () => {
  const gaps = [
    { from: h(12), to: h(15) },
    { from: h(16), to: h(18) },
  ];
  const y = gridY(h(8), 1, gaps, 30);

  it('sin rangos cerrados es lineal', () => {
    expect(gridY(h(8), 2)(h(9))).toBe(120);
  });

  it('antes del primer rango no cambia', () => {
    expect(y(h(10))).toBe(120);
    expect(y(h(12))).toBe(240);
  });

  it('cada rango cerrado ocupa solo el divisor', () => {
    expect(y(h(15))).toBe(270);
    expect(y(h(16))).toBe(330);
    expect(y(h(18))).toBe(360);
    expect(y(h(20))).toBe(480);
  });

  it('un minuto adentro de un rango cae en su divisor, en proporción', () => {
    expect(y(h(17))).toBe(345);
  });
});

it('visibleHours saca las horas de adentro de un rango cerrado', () => {
  expect(visibleHours([h(11), h(12), h(13), h(14), h(15), h(16)], [{ from: h(12), to: h(15) }])).toEqual([
    h(11),
    h(12),
    h(15),
    h(16),
  ]);
});
