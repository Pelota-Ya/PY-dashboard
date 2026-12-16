import { z } from 'zod';
import type { BlockRangeInput } from '@/lib/types/panel';

/** Como en la API: bloqueos en múltiplos de 15 minutos. */
const hhmm = /^([01]\d|2[0-3]):(00|15|30|45)$/;
const QUARTER = 'En punto, y cuarto, y media o menos cuarto.';
const date = /^\d{4}-\d{2}-\d{2}$/;
/** Lo mismo que acepta la API (MAX_BLOCK_DAYS). */
export const MAX_BLOCK_DAYS = 62;

export const BLOCK_REASONS = ['Lluvia', 'Feriado', 'Vacaciones', 'Torneo', 'Mantenimiento'] as const;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** "Bloquear varios": canchas, desde–hasta, todo el día u horario, y motivo. */
export const blockRangeSchema = z
  .object({
    courtIds: z.array(z.string()).min(1, 'Elegí al menos una cancha.'),
    fromDate: z.string().regex(date, 'Elegí desde qué día.'),
    toDate: z.string().regex(date, 'Elegí hasta qué día.'),
    allDay: z.boolean(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    reason: z.string().trim().min(2, 'Contá el motivo.').max(80, 'Hasta 80 letras.'),
  })
  .superRefine((v, ctx) => {
    if (date.test(v.fromDate) && date.test(v.toDate)) {
      if (v.toDate < v.fromDate)
        ctx.addIssue({ code: 'custom', path: ['toDate'], message: 'Tiene que ser el mismo día o después de "Desde".' });
      else if (daysBetween(v.fromDate, v.toDate) > MAX_BLOCK_DAYS)
        ctx.addIssue({ code: 'custom', path: ['toDate'], message: `Hasta ${MAX_BLOCK_DAYS} días por vez.` });
    }
    if (v.allDay) return;
    if (!v.startTime) ctx.addIssue({ code: 'custom', path: ['startTime'], message: 'Elegí desde qué hora.' });
    else if (!hhmm.test(v.startTime)) ctx.addIssue({ code: 'custom', path: ['startTime'], message: QUARTER });
    if (!v.endTime) ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'Elegí hasta qué hora.' });
    else if (!hhmm.test(v.endTime)) ctx.addIssue({ code: 'custom', path: ['endTime'], message: QUARTER });
    else if (v.startTime === v.endTime)
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'Tiene que ser distinta de "Desde".' });
  });

export type BlockRangeForm = z.input<typeof blockRangeSchema>;

export function toBlockRangeInput(v: z.output<typeof blockRangeSchema>): BlockRangeInput {
  return {
    courtIds: v.courtIds,
    fromDate: v.fromDate,
    toDate: v.toDate,
    allDay: v.allDay,
    ...(v.allDay ? {} : { startTime: v.startTime, endTime: v.endTime }),
    reason: v.reason,
  };
}
