import { z } from 'zod';
import { isArPhone, PERSON_NAME, PERSON_NAME_MESSAGE, PHONE_MESSAGE } from '@/lib/input-rules';
import type { StaffInput } from '@/lib/types/panel';

/** Alta de un encargado (los mismos topes que la API: nombre 2–80, email hasta 200). */
export const staffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Cargá el nombre.')
    .min(2, 'Al menos 2 letras.')
    .max(80, 'Hasta 80 letras.')
    .regex(PERSON_NAME, PERSON_NAME_MESSAGE),
  email: z.string().trim().min(1, 'Cargá el email.').max(200, 'Hasta 200 letras.').email('Revisá el email.'),
  // Opcional: sirve para mandarle el link por WhatsApp.
  phone: z
    .string()
    .trim()
    .refine((v) => !v || isArPhone(v), PHONE_MESSAGE),
});

export type StaffForm = z.input<typeof staffSchema>;

export function toStaffInput(v: z.output<typeof staffSchema>): StaffInput {
  return { name: v.name, email: v.email.toLowerCase(), ...(v.phone && { phone: v.phone }) };
}
