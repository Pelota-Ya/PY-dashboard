import { describe, expect, it } from 'vitest';
import {
  cancelNotice,
  dateChangeNotice,
  playerWhatsappUrl,
  recurringCancelledNotice,
  recurringChangeNotice,
  recurringNotice,
  whatsappUrl,
} from './whatsapp';

describe('playerWhatsappUrl', () => {
  const text = (url: string | null) => new URL(url!).searchParams.get('text');

  it('agrega el link del club al final del aviso', () => {
    expect(text(playerWhatsappUrl('+5491123456789', 'Hola Juan.', 'los-aromos'))).toBe(
      'Hola Juan.\n\nPara reservar otro turno: https://pelotaya.com.ar/los-aromos',
    );
  });

  it('si el club no cargó, manda el aviso solo', () => {
    expect(text(playerWhatsappUrl('+5491123456789', 'Hola Juan.', undefined))).toBe('Hola Juan.');
  });
});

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
      'Hola Rodrigo, te escribimos de Club Los Aromos. Tuvimos que cancelar tu turno del mar 1/12 a las 21:00 en la Cancha 2. Disculpá las molestias. Si querés, te buscamos otro horario.',
    );
  });

  it('reserva rechazada: no dice "cancelamos", dice que no se pudo confirmar', () => {
    expect(cancelNotice('rejected', turn)).toBe(
      'Hola Rodrigo, te escribimos de Club Los Aromos. No pudimos confirmar tu reserva del mar 1/12 a las 21:00 en la Cancha 2, así que el horario quedó libre. Si querés, te buscamos otro.',
    );
  });
});

describe('recurringNotice', () => {
  const ask = {
    customerName: ' Juan Pérez',
    clubName: 'Club Los Aromos',
    weekday: 'martes',
    time: '21:00',
    day: 'mar 8/12',
  };

  it('aprobado: le confirma el día y la hora de todas las semanas', () => {
    expect(recurringNotice('approved', ask)).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. ¡Listo! Te dejamos fijo los martes a las 21:00, empezando el mar 8/12. Si alguna semana no pueden venir, avisanos.',
    );
  });

  it('no aprobado: aclara que el turno de ese día sigue en pie', () => {
    expect(recurringNotice('rejected', ask)).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Por ahora no podemos dejarte fijo los martes a las 21:00, pero tu turno del mar 8/12 sigue en pie. Si querés, vemos otro horario.',
    );
  });
});

describe('cambios de un turno fijo', () => {
  const who = { customerName: 'Juan Pérez', clubName: 'Club Los Aromos', time: '22:00', courtName: 'Cancha 2' };

  it('todo el turno fijo: desde cuándo y cómo queda', () => {
    expect(recurringChangeNotice({ ...who, from: 'lun 4/1', repeat: '1º y 2º lunes de cada mes' })).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Desde el lun 4/1, tu turno fijo pasa a ser 1º y 2º lunes de cada mes a las 22:00 en Cancha 2. Cualquier cosa, avisanos.',
    );
  });

  it('una sola fecha: aclara que las demás siguen igual', () => {
    expect(dateChangeNotice({ ...who, day: 'lun 21/12' })).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Solo por esta vez, tu turno del lun 21/12 va a las 22:00 en Cancha 2. Los demás siguen igual.',
    );
    expect(dateChangeNotice({ ...who, day: 'lun 21/12', newDay: 'mar 22/12', time: '01:00' })).toBe(
      'Hola Juan, te escribimos de Club Los Aromos. Solo por esta vez, tu turno del lun 21/12 pasa al mar 22/12 a las 01:00 en Cancha 2. Los demás siguen igual.',
    );
  });
});

describe('recurringCancelledNotice', () => {
  it('avisa la baja sin pedir disculpas: casi siempre la pidió el jugador', () => {
    expect(
      recurringCancelledNotice({
        customerName: 'Juan Pérez',
        clubName: 'Los Aromos',
        weekday: 'martes',
        time: '21:00',
        courtName: 'Cancha 1',
        from: 'mar 22/12',
      }),
    ).toBe(
      'Hola Juan, te escribimos de Los Aromos. Dimos de baja tu turno fijo de los martes a las 21:00 en la Cancha 1, así que ya no corre desde el mar 22/12.',
    );
  });
});
