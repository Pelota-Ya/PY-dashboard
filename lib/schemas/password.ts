import { z } from 'zod';

/** Mismos topes que valida la API al guardar la contraseña con el link. */
export const MIN_PASSWORD = 8;

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(MIN_PASSWORD, `Tiene que tener al menos ${MIN_PASSWORD} caracteres.`)
      .max(200, 'Puede tener hasta 200 caracteres.'),
    repeat: z.string(),
  })
  .refine((v) => v.password === v.repeat, { path: ['repeat'], message: 'No coinciden. Escribila igual.' });

export type NewPasswordForm = z.input<typeof newPasswordSchema>;
