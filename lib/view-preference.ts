/** Con qué vista abre "Hoy" en ESTE dispositivo: cada encargado elige la suya (no viaja a la API). */
export type TodayView = 'agenda' | 'canchas';

const KEY = 'cy:vista-hoy';

export function readTodayView(): TodayView {
  try {
    return localStorage.getItem(KEY) === 'canchas' ? 'canchas' : 'agenda';
  } catch {
    return 'agenda';
  }
}

export function saveTodayView(v: TodayView) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // Navegación privada sin almacenamiento: se usa la de siempre.
  }
}
