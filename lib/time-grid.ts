/** Un rango en minutos desde las 00:00 del día (puede pasar de 1440 si cruza la medianoche). */
export interface MinuteRange {
  from: number;
  to: number;
}

/** Alto, en píxeles, del divisor que reemplaza un rango en que no abre ningún día. */
export const GAP_PX = 32;

/**
 * Horas enteras de la grilla en que no abre ningún día ni hay nada cargado, juntas en rangos: se achican a un divisor
 * ("Cerrado de 13:00 a 17:00") para no llenar la pantalla de gris. Solo horas completas, de 60 minutos.
 */
export function closedGaps(grid: MinuteRange, busy: MinuteRange[]): MinuteRange[] {
  const gaps: MinuteRange[] = [];
  for (let h = grid.from; h + 60 <= grid.to; h += 60) {
    if (busy.some((b) => b.from < h + 60 && h < b.to)) continue;
    const last = gaps.at(-1);
    if (last && last.to === h) last.to = h + 60;
    else gaps.push({ from: h, to: h + 60 });
  }
  return gaps;
}

/**
 * Pasa minutos a píxeles desde arriba de la grilla, con cada rango cerrado achicado a `gapPx`. Un minuto dentro de un
 * rango cerrado cae en su divisor, en proporción.
 */
export function gridY(from: number, scale: number, gaps: MinuteRange[] = [], gapPx = GAP_PX) {
  return (minute: number) => {
    let px = (minute - from) * scale;
    for (const g of gaps) {
      if (minute >= g.to) px += gapPx - (g.to - g.from) * scale;
      else if (minute > g.from)
        return (g.from - from) * scale + offsetBefore(g) + ((minute - g.from) / (g.to - g.from)) * gapPx;
    }
    return px;
  };

  function offsetBefore(gap: MinuteRange) {
    return gaps.filter((g) => g.to <= gap.from).reduce((sum, g) => sum + gapPx - (g.to - g.from) * scale, 0);
  }
}

/** Las horas que se rotulan a la izquierda: las de adentro de un rango cerrado no (no tienen fila). */
export const visibleHours = (hours: number[], gaps: MinuteRange[] = []) =>
  hours.filter((h) => !gaps.some((g) => h > g.from && h < g.to));
