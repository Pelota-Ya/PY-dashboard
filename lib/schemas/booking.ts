import { TZDate } from '@date-fns/tz';
import { z } from 'zod';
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
    blockReason: z.string().trim().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'booking') {
      if (!v.customerName || v.customerName.length < 2)
        ctx.addIssue({ code: 'custom', path: ['customerName'], message: 'Cargá el nombre.' });
      if (!v.customerPhone || v.customerPhone.replace(/\D/g, '').length < 8)
        ctx.addIssue({ code: 'custom', path: ['customerPhone'], message: 'Cargá un celular válido.' });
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
