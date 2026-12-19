import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { saveErrorAction } from './manual-booking-errors';

const err = (code: string, message = 'Mensaje de la API.') => new ApiError(409, code, message);

describe('saveErrorAction: qué hace la hoja de Nuevo turno con cada error', () => {
  it('se pisa con otro turno: error en Hora y refresca la agenda para decir con quién', () => {
    expect(saveErrorAction(err('SLOT_TAKEN'), 'booking')).toEqual({
      type: 'field',
      field: 'time',
      message: 'Ese horario se pisa con otro turno o bloqueo.',
      refresh: true,
    });
  });

  it('ya estaba guardado de un intento que se cortó: cierra y muestra el aviso de la API', () => {
    expect(saveErrorAction(err('ALREADY_SAVED', 'Este turno ya se había guardado…'), 'booking')).toEqual({
      type: 'already-saved',
      message: 'Este turno ya se había guardado…',
    });
  });

  it('se guardó y después lo cancelaron: pedido nuevo', () => {
    expect(saveErrorAction(err('SAVED_THEN_CANCELLED'), 'booking').type).toBe('new-request');
  });

  it('corte o demora: ofrece reintentar y explica que no se duplica', () => {
    expect(saveErrorAction(new ApiError(0, 'NETWORK', 'x'), 'booking')).toEqual({
      type: 'retry',
      message: 'No hay conexión. Tocá "Reintentar": si el turno ya se había guardado, no se carga dos veces.',
    });
    expect(saveErrorAction(new ApiError(0, 'TIMEOUT', 'x'), 'block')).toEqual({
      type: 'retry',
      message:
        'Está tardando más de lo normal. Tocá "Reintentar": si el bloqueo ya se había guardado, no se carga dos veces.',
    });
  });

  it('cada error de campo va a su campo', () => {
    expect(saveErrorAction(err('PAST_DATE'), 'booking')).toMatchObject({ field: 'date' });
    expect(saveErrorAction(err('BAD_PHONE'), 'booking')).toMatchObject({ field: 'customerPhone' });
    expect(saveErrorAction(err('OUTSIDE_HOURS'), 'booking')).toMatchObject({ field: 'time' });
    expect(saveErrorAction(err('RECURRING_CLASH', 'Choca con el fijo.'), 'booking')).toMatchObject({
      field: 'time',
      message: expect.stringMatching(/^Choca con el fijo\. Elegí otro horario/),
    });
    expect(saveErrorAction(err('NOT_FOUND'), 'booking').type).toBe('court-gone');
  });

  it('cualquier otro error: toast con el mensaje', () => {
    expect(saveErrorAction(new Error('Algo salió mal.'), 'booking')).toEqual({
      type: 'toast',
      message: 'Algo salió mal.',
    });
  });
});
