import { TZDate } from '@date-fns/tz';
import { z } from 'zod';
import { isArPhone, PERSON_NAME, PERSON_NAME_MESSAGE, PHONE_MESSAGE } from '@/lib/input-rules';
import { pesosSchema } from '@/lib/schemas/price';
import type { ManualBookingInput } from '@/lib/types/panel';

const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Formulario de turno manual o bloqueo (mensajes en español, voseo). */
export const manualBookingSchema = z
  .object({
    kind: z.enum(['booking', 'block']),
    courtId: z.string().min(1, 'Elegí una cancha.'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elegí el día.'),
    time: z.string().regex(hhmm, 'Elegí la hora.'),
    durationMinutes: z.coerce
      .number()
      .int()
      .min(15, 'Mínimo 15 minutos.')
      .refine((n) => n % 15 === 0, 'La duración va en múltiplos de 15 minutos.'),
    customerName: z.string().trim().optional(),
    customerPhone: z.string().trim().optional(),
    // Vacío = sin precio explícito → la API usa el de la franja (no $0). "38.000" son $38.000, no $38.
    price: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? undefined : String(v)),
      pesosSchema('Ingresá el precio.').optional(),
    ),
    blockReason: z.string().trim().max(80, 'Hasta 80 letras.').optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'booking') {
      if (!v.customerName) ctx.addIssue({ code: 'custom', path: ['customerName'], message: 'Cargá el nombre.' });
      else if (v.customerName.length < 2)
        ctx.addIssue({ code: 'custom', path: ['customerName'], message: 'Al menos 2 letras.' });
      else if (v.customerName.length > 60)
        ctx.addIssue({ code: 'custom', path: ['customerName'], message: 'Hasta 60 letras.' });
      else if (!PERSON_NAME.test(v.customerName))
        ctx.addIssue({ code: 'custom', path: ['customerName'], message: PERSON_NAME_MESSAGE });
      if (!v.customerPhone) ctx.addIssue({ code: 'custom', path: ['customerPhone'], message: 'Cargá el celular.' });
      else if (!isArPhone(v.customerPhone))
        ctx.addIssue({ code: 'custom', path: ['customerPhone'], message: PHONE_MESSAGE });
    } else if (!v.blockReason || v.blockReason.length < 2) {
      ctx.addIssue({ code: 'custom', path: ['blockReason'], message: 'Contá el motivo (ej. lluvia).' });
    }
  });

export type ManualBookingForm = z.input<typeof manualBookingSchema>;

/** Día (AAAA-MM-DD) y hora (HH:MM) en la zona del club → instante. null si alguno está incompleto. */
export function localInstant(date: string, time: string, timezone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hhmm.test(time)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new TZDate(y, m - 1, d, h, min, timezone);
}

/** Fecha + hora local del club → ISO con el offset de esa zona (la API exige la zona explícita). */
export function toApiInput(v: z.output<typeof manualBookingSchema>, timezone: string): ManualBookingInput {
  const start = localInstant(v.date, v.time, timezone)!;
  const end = new TZDate(start.getTime() + v.durationMinutes * 60_000, timezone);
  return {
    kind: v.kind,
    courtId: v.courtId,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    ...(v.kind === 'booking'
      ? { customerName: v.customerName, customerPhone: v.customerPhone, price: v.price }
      : { blockReason: v.blockReason }),
  };
}
