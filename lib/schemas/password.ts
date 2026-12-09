import { z } from 'zod';

/** Mismos topes que valida la API al guardar la contraseña con el link. */
export const MIN_PASSWORD = 8;

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(MIN_PASSWORD, `Tiene que tener al menos ${MIN_PASSWORD} caracteres.`)
      // bcrypt usa solo los primeros 72 bytes: la API rechaza el resto (una ñ o una tilde ocupan 2).
      .refine((p) => new TextEncoder().encode(p).length <= 72, 'Es demasiado larga: usá una más corta (la ñ y las letras con tilde cuentan doble).'),
    repeat: z.string(),
  })
  .refine((v) => v.password === v.repeat, { path: ['repeat'], message: 'No coinciden. Escribila igual.' });

export type NewPasswordForm = z.input<typeof newPasswordSchema>;
