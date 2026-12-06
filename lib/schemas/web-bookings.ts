import { z } from 'zod';

const int = (min: number, max: number, label: string) =>
  z.coerce
    .number({ message: `Cargá ${label}.` })
    .int('Sin decimales.')
    .min(min, `${label[0].toUpperCase()}${label.slice(1)}: entre ${min} y ${max}.`)
    .max(max, `${label[0].toUpperCase()}${label.slice(1)}: entre ${min} y ${max}.`);

/** Ajustes del freno al acaparamiento (mismos rangos que valida la API). */
export const webBookingsSchema = z
  .object({
    maxActiveNew: int(1, 20, 'el tope para números nuevos'),
    maxActiveKnown: int(1, 50, 'el tope para clientes conocidos'),
    requireApprovalForNew: z.boolean(),
    burstThreshold: int(2, 50, 'la cantidad de reservas de la alerta'),
    burstWindowMinutes: int(5, 240, 'los minutos de la alerta'),
    playersChooseCourt: z.boolean(),
  })
  .refine((v) => v.maxActiveNew <= v.maxActiveKnown, {
    path: ['maxActiveNew'],
    message: 'No puede ser mayor que el tope de clientes conocidos.',
  });

export type WebBookingsForm = z.input<typeof webBookingsSchema>;
