import { z } from 'zod';
import { toMinutes, toTime } from '@/lib/schemas/court';
import { formatPhone } from '@/lib/format';
import { isArPhone, PERSON_NAME, PERSON_NAME_MESSAGE, PHONE_MESSAGE } from '@/lib/input-rules';
import { pesosSchema } from '@/lib/schemas/price';
import { isEveryWeek } from '@/lib/recurring';
import type { RecurringBooking, RecurringBookingInput, RecurringBookingPatch } from '@/lib/types/panel';

const date = /^\d{4}-\d{2}-\d{2}$/;
const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
const optional = (v: unknown) => (v === '' || v === null || v === undefined ? undefined : String(v));

/** Alta y edición de un turno fijo (mensajes en español, voseo). En la edición, "desde" y "hasta" no se mandan. */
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
    // Qué vez de ese día en el mes (1º a 5º). Todas = todas las semanas.
    weeksOfMonth: z.array(z.number().int().min(1).max(5)).min(1, 'Elegí al menos una semana.'),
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
    ...(!isEveryWeek(v.weeksOfMonth) && { weeksOfMonth: sortWeeks(v.weeksOfMonth) }),
    customerName: v.customerName,
    customerPhone: v.customerPhone,
    ...(v.label && { label: v.label }),
    ...(v.price !== undefined && { price: v.price }),
    startsOn: v.startsOn,
    ...(v.endsOn && { endsOn: v.endsOn }),
  };
}

const sortWeeks = (weeks: number[]) => [...new Set(weeks)].sort((a, b) => a - b);

/**
 * Edición: solo lo que cambió. Para la API, mandar un campo es cambiarlo: con el precio de más, las fechas ya agendadas
 * perderían el suyo. Vacío en nombre o precio los borra (precio vacío = el de la franja de cada fecha).
 */
export function toRecurringPatch(r: RecurringBooking, v: RecurringValues): RecurringBookingPatch {
  const label = v.label ?? null;
  const price = v.price ?? null;
  return {
    ...schedulePatch(r, v),
    ...((v.customerName !== r.customer.name || v.customerPhone !== formatPhone(r.customer.phone)) && {
      customerName: v.customerName,
      customerPhone: v.customerPhone,
    }),
    ...(label !== r.label && { label }),
    ...(price !== r.price && { price }),
  };
}

/** El formulario de edición arranca con el turno fijo tal como está. */
export function recurringToForm(r: RecurringBooking, today: string): RecurringForm {
  return {
    courtId: r.courtId,
    dayOfWeek: r.dayOfWeek,
    time: toTime(r.startMinute),
    durationMinutes: r.durationMinutes,
    weeksOfMonth: r.weeksOfMonth,
    customerName: r.customer.name,
    customerPhone: formatPhone(r.customer.phone),
    label: r.label ?? '',
    price: r.price === null ? '' : String(r.price),
    startsOn: today,
    endsOn: '',
  };
}

/**
 * Solo el horario que se está eligiendo en la edición, para la vista previa. null si es el mismo que tiene o si falta
 * elegir algo (la hora o al menos una semana).
 */
export function schedulePatch(
  r: RecurringBooking,
  v: Pick<RecurringForm, 'courtId' | 'dayOfWeek' | 'time' | 'durationMinutes' | 'weeksOfMonth'>,
) {
  if (!hhmm.test(v.time) || v.weeksOfMonth.length === 0) return null;
  const next = {
    courtId: v.courtId,
    dayOfWeek: Number(v.dayOfWeek),
    startMinute: toMinutes(v.time),
    durationMinutes: Number(v.durationMinutes),
    weeksOfMonth: sortWeeks(v.weeksOfMonth),
  };
  const same =
    next.courtId === r.courtId &&
    next.dayOfWeek === r.dayOfWeek &&
    next.startMinute === r.startMinute &&
    next.durationMinutes === r.durationMinutes &&
    next.weeksOfMonth.join() === sortWeeks(r.weeksOfMonth).join();
  return same ? null : next;
}
