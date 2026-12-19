import { ApiError } from '@/lib/api-client';

/** Qué hace la hoja de "Nuevo turno" con cada error del alta. La hoja solo lo aplica (lógica testeable sin React). */
export type SaveErrorAction =
  /** Error en un campo. `refresh`: la agenda estaba vieja, así el aviso de arriba del botón dice con quién se pisa. */
  | { type: 'field'; field: 'time' | 'date' | 'customerPhone'; message: string; refresh?: boolean }
  /** La cancha elegida ya no existe (la borraron mientras se cargaba el turno). */
  | { type: 'court-gone'; message: string }
  /** Ya estaba guardado de un intento anterior que se cortó: no se carga otro, se cierra la hoja y se avisa. */
  | { type: 'already-saved'; message: string }
  /** Se guardó y después lo cancelaron: la próxima vez es un pedido nuevo (clave nueva). */
  | { type: 'new-request'; message: string }
  /** No se sabe si llegó. Reintentar es seguro: la clave evita el turno doble. */
  | { type: 'retry'; message: string }
  | { type: 'toast'; message: string };

const code = (e: Error) => (e instanceof ApiError ? e.code : null);

export function saveErrorAction(e: Error, kind: 'booking' | 'block'): SaveErrorAction {
  switch (code(e)) {
    case 'SLOT_TAKEN':
      return { type: 'field', field: 'time', message: 'Ese horario se pisa con otro turno o bloqueo.', refresh: true };
    case 'OUTSIDE_HOURS':
      return { type: 'field', field: 'time', message: e.message };
    // Fecha de un turno fijo sin agendar todavía (a más de 4 semanas, en general): el aviso de antes de guardar no la ve.
    case 'RECURRING_CLASH':
      return {
        type: 'field',
        field: 'time',
        message: `${e.message} Elegí otro horario o salteá esa fecha desde el turno fijo, en Turnos fijos.`,
      };
    case 'PAST_DATE':
      return { type: 'field', field: 'date', message: e.message };
    case 'BAD_PHONE':
      return { type: 'field', field: 'customerPhone', message: e.message };
    case 'NOT_FOUND':
      return { type: 'court-gone', message: 'La cancha que habías elegido ya no existe. Revisá la cancha y la hora.' };
    case 'ALREADY_SAVED':
      return { type: 'already-saved', message: e.message };
    case 'SAVED_THEN_CANCELLED':
      return { type: 'new-request', message: e.message };
    case 'TIMEOUT':
    case 'NETWORK': {
      const why = code(e) === 'TIMEOUT' ? 'Está tardando más de lo normal.' : 'No hay conexión.';
      const what = kind === 'block' ? 'el bloqueo' : 'el turno';
      return {
        type: 'retry',
        message: `${why} Tocá "Reintentar": si ${what} ya se había guardado, no se carga dos veces.`,
      };
    }
    default:
      return { type: 'toast', message: e.message };
  }
}
