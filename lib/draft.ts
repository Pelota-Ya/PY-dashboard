/**
 * Ajusta un borrador guardado a lo de ahora:
 * - `slot`: si la hoja se abrió tocando un hueco, el hueco manda sobre lo guardado.
 * - Si la cancha guardada ya no existe: la primera que hay y la hora vacía, para que el encargado la revise.
 * - La duración tiene que ser una de esa cancha (un turno o dos): si no, un turno. Si no, un borrador de una cancha de
 *   90 min guardaba 90 en una de 60 y pisaba medio turno siguiente.
 * - Turno fijo que empezaba en un día que ya pasó: empieza hoy.
 */
export function fitDraft<T extends { courtId: string; time?: string; durationMinutes?: unknown; startsOn?: string }>(
  saved: T,
  o: { slot?: Partial<T>; courts: { id: string; slotMinutes: number }[]; today?: string },
): T {
  const merged: T = { ...saved, ...o.slot };
  const exists = o.courts.some((c) => c.id === merged.courtId);
  const fixed: T = exists ? merged : { ...merged, courtId: o.courts[0]?.id ?? '', time: '' };
  const slot = o.courts.find((c) => c.id === fixed.courtId)?.slotMinutes;
  const d = Number(fixed.durationMinutes);
  const duration = slot && d !== slot && d !== slot * 2 ? { durationMinutes: slot } : {};
  const startsOn = o.today && fixed.startsOn && fixed.startsOn < o.today ? { startsOn: o.today } : {};
  return { ...fixed, ...duration, ...startsOn };
}
