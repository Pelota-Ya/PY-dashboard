import { z } from 'zod';
import { toMinutes } from '@/lib/schemas/court';
import { isArPhone, PERSON_NAME, PERSON_NAME_MESSAGE, PHONE_MESSAGE } from '@/lib/input-rules';
import { pesosSchema } from '@/lib/schemas/price';
import type { RecurringBookingInput } from '@/lib/types/panel';

const date = /^\d{4}-\d{2}-\d{2}$/;
const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
const optional = (v: unknown) => (v === '' || v === null || v === undefined ? undefined : String(v));

/** Alta de un turno fijo (mensajes en español, voseo). */
export const recurringSchema = z
  .object({
    courtId: z.string().min(1, 'Elegí una cancha.'),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    time: z.string().regex(hhmm, 'Elegí la hora.'),
    durationMinutes: z.coerce
      .number()
      .int()
      .min(15, 'Mínimo 15 minutos.')
      .max(300, 'Hasta 5 horas.')
      .refine((n) => n % 15 === 0, 'La duración va en múltiplos de 15 minutos.'),
    customerName: z
      .string()
      .trim()
      .min(1, 'Cargá el nombre.')
      .min(2, 'Al menos 2 letras.')
      .max(60, 'Hasta 60 letras.')
      .regex(PERSON_NAME, PERSON_NAME_MESSAGE),
    customerPhone: z.string().trim().min(1, 'Cargá el celular.').refine(isArPhone, PHONE_MESSAGE),
    label: z.preprocess(optional, z.string().trim().max(60, 'Hasta 60 letras.').optional()),
    // Vacío = el precio de la franja de cada fecha. "38.000" son $38.000, no $38.
    price: z.preprocess(optional, pesosSchema('Ingresá el precio.').optional()),
    startsOn: z.string().regex(date, 'Elegí desde cuándo.'),
    endsOn: z.preprocess(optional, z.string().regex(date, 'La fecha no es válida.').optional()),
  })
  .refine((v) => !v.endsOn || v.endsOn >= v.startsOn, {
    path: ['endsOn'],
    message: 'Tiene que ser después de "Desde".',
  });

export type RecurringForm = z.input<typeof recurringSchema>;
export type RecurringValues = z.output<typeof recurringSchema>;

export function toRecurringInput(v: RecurringValues): RecurringBookingInput {
  return {
    courtId: v.courtId,
    dayOfWeek: v.dayOfWeek,
    startMinute: toMinutes(v.time),
    durationMinutes: v.durationMinutes,
    customerName: v.customerName,
    customerPhone: v.customerPhone,
    ...(v.label && { label: v.label }),
    ...(v.price !== undefined && { price: v.price }),
    startsOn: v.startsOn,
    ...(v.endsOn && { endsOn: v.endsOn }),
  };
}
