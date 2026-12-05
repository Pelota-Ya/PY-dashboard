import { describe, expect, it } from 'vitest';
import { supportWhatsAppUrl } from './support';

describe('supportWhatsAppUrl', () => {
  it('arma el link de WhatsApp con el mensaje ya escrito', () => {
    expect(supportWhatsAppUrl('+54 9 11 2345-6789', 'Hola, me olvidé la contraseña')).toBe(
      'https://wa.me/5491123456789?text=Hola%2C%20me%20olvid%C3%A9%20la%20contrase%C3%B1a',
    );
  });

  it('sin número cargado (o incompleto) no hay link', () => {
    expect(supportWhatsAppUrl(undefined, 'Hola')).toBeNull();
    expect(supportWhatsAppUrl('', 'Hola')).toBeNull();
    expect(supportWhatsAppUrl('1234', 'Hola')).toBeNull();
  });
});
