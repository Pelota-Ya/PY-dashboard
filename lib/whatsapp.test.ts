import { describe, expect, it } from 'vitest';
import { cancelNotice, whatsappUrl } from './whatsapp';

describe('whatsappUrl', () => {
  it('arma el link de WhatsApp con el mensaje ya escrito', () => {
    expect(whatsappUrl('+54 9 11 2345-6789', 'Hola, me olvidé la contraseña')).toBe(
      'https://wa.me/5491123456789?text=Hola%2C%20me%20olvid%C3%A9%20la%20contrase%C3%B1a',
    );
  });

  it('sin número cargado (o incompleto) no hay link', () => {
    expect(whatsappUrl(undefined, 'Hola')).toBeNull();
    expect(whatsappUrl('', 'Hola')).toBeNull();
    expect(whatsappUrl('1234', 'Hola')).toBeNull();
  });
});

describe('cancelNotice', () => {
  const turn = {
    customerName: '  Rodrigo Sosa ',
    clubName: 'Club Los Aromos',
    day: 'mar 1/12',
    time: '21:00',
    courtName: 'Cancha 2',
  };

  it('cancelado por el club: saluda por el nombre, dice qué turno y ofrece otro horario', () => {
    expect(cancelNotice('cancelled', turn)).toBe(
      'Hola Rodrigo, te escribimos de Club Los Aromos. Tuvimos que cancelar tu turno del mar 1/12 a las 21:00 en Cancha 2. Disculpá las molestias. Si querés, te buscamos otro horario.',
    );
  });

  it('sin el nombre del club todavía, "del club" (no "de el club"); cancha con cualquier nombre', () => {
    expect(cancelNotice('cancelled', { ...turn, clubName: null, courtName: 'Pádel 1' })).toBe(
      'Hola Rodrigo, te escribimos del club. Tuvimos que cancelar tu turno del mar 1/12 a las 21:00 en Pádel 1. Disculpá las molestias. Si querés, te buscamos otro horario.',
    );
  });

  it('reserva rechazada: no dice "cancelamos", dice que no se pudo confirmar', () => {
    expect(cancelNotice('rejected', turn)).toBe(
      'Hola Rodrigo, te escribimos de Club Los Aromos. No pudimos confirmar tu reserva del mar 1/12 a las 21:00 en Cancha 2, así que el horario quedó libre. Si querés, te buscamos otro.',
    );
  });
});
