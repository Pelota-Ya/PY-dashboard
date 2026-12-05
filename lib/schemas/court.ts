import { z } from 'zod';
import type { CourtInput, PanelCourt } from '@/lib/types/panel';

/** Adaptado de cancha-ya-admin/lib/schemas/court.ts: mismas reglas que la API (courts/core). */

/** En el orden en que se dicen: lunes primero. El número es el de la API (0 = domingo). */
export const WEEK = [
  { day: 1, label: 'Lu' },
  { day: 2, label: 'Ma' },
  { day: 3, label: 'Mi' },
  { day: 4, label: 'Ju' },
  { day: 5, label: 'Vi' },
  { day: 6, label: 'Sá' },
  { day: 0, label: 'Do' },
];
export const SLOT_MINUTES = [60, 90, 120, 45, 30];
export const SPORTS: Record<string, string> = {
  futbol5: 'Fútbol 5',
  futbol7: 'Fútbol 7',
  futbol11: 'Fútbol 11',
  padel: 'Pádel',
  tenis: 'Tenis',
  voley: 'Vóley',
  handball: 'Handball',
  basquet: 'Básquet',
  otro: 'Otro',
};
export const MAX_PRICE = 100_000_000;
const DAY_NAME = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** 1140 → "19:00". 1440 (cierre a medianoche) → "00:00". */
export const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Si el horario no entra en turnos justos, a qué hora termina el último (lo que sobra no se puede reservar). */
export function lastSlotEnd(from: string, to: string, slotMinutes: number): string | null {
  const start = toMinutes(from);
  const length = (toMinutes(to) - start + 1440) % 1440 || 1440;
  return Number.isNaN(length) || length % slotMinutes === 0 ? null : toTime(start + length - (length % slotMinutes));
}

export function describeDays(days: number[]): string {
  if (days.length === 7) return 'Todos los días';
  return WEEK.filter((d) => days.includes(d.day))
    .map((d) => d.label)
    .join(' ');
}

/** El primer horario que se pisa con otro (también de madrugada y entre sábado y domingo), con el día. */
export function overlappingBlock(blocks: { days: number[]; from: string; to: string }[]) {
  const week = blocks
    .flatMap((b, index) =>
      b.days.map((day) => {
        const start = toMinutes(b.from);
        const end = toMinutes(b.to) || 1440;
        return { index, day, start: day * 1440 + start, length: end > start ? end - start : end + 1440 - start };
      }),
    )
    .filter((r) => !Number.isNaN(r.start) && !Number.isNaN(r.length))
    .sort((a, b) => a.start - b.start);
  for (let i = 0; i < week.length && week.length > 1; i++) {
    const next = week[(i + 1) % week.length];
    const gap = i + 1 < week.length ? next.start - week[i].start : next.start + 7 * 1440 - week[i].start;
    if (gap < week[i].length) return { index: Math.max(next.index, week[i].index), day: DAY_NAME[next.day] };
  }
  return null;
}

const time = z.string().regex(/^\d{2}:\d{2}$/, 'Elegí la hora.');

export const courtSchema = z.object({
  name: z.string().trim().min(1, 'Ingresá el nombre.').max(60, 'Hasta 60 letras.'),
  description: z.string().trim().max(100, 'Hasta 100 letras.'),
  sportCode: z.string(),
  slotMinutes: z.number(),
  active: z.boolean(),
  schedule: z
    .array(
      z.object({
        days: z.array(z.number()).min(1, 'Elegí al menos un día.'),
        from: time,
        to: time,
        price: z
          .string()
          .refine((v) => !v.includes(','), 'Sin centavos: el precio va en pesos enteros.')
          .transform((v) => v.replace(/[.$\s]/g, ''))
          .pipe(
            z
              .string()
              .regex(/^\d+$/, 'Ingresá el precio.')
              .transform(Number)
              .refine((p) => p <= MAX_PRICE, 'Hasta $100.000.000.'),
          ),
      }),
    )
    .min(1, 'Cargá al menos un horario.')
    .superRefine((blocks, ctx) => {
      const clash = overlappingBlock(blocks);
      if (clash)
        ctx.addIssue({
          code: 'custom',
          path: [clash.index, 'days'],
          message: `Se pisa con otro horario el ${clash.day}. Cambiá los días o las horas.`,
        });
    }),
});
export type CourtForm = z.input<typeof courtSchema>;
export type CourtValues = z.output<typeof courtSchema>;

export const EMPTY_BLOCK: CourtForm['schedule'][number] = {
  days: WEEK.map((d) => d.day),
  from: '09:00',
  to: '00:00',
  price: '',
};

type Rule = PanelCourt['priceRules'][number];

/** Junta los días que comparten horario y precio: la API guarda una franja por día. */
export function groupRules(rules: Rule[]): CourtForm['schedule'] {
  const groups = new Map<string, { days: number[]; startMinute: number; endMinute: number; price: number }>();
  for (const r of rules) {
    const key = `${r.startMinute}-${r.endMinute}-${r.price}`;
    const g = groups.get(key) ?? { days: [], startMinute: r.startMinute, endMinute: r.endMinute, price: r.price };
    g.days.push(r.dayOfWeek);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, days: g.days.sort((a, b) => a - b) }))
    .sort((a, b) => a.startMinute - b.startMinute || a.days[0] - b.days[0])
    .map((g) => ({ days: g.days, from: toTime(g.startMinute), to: toTime(g.endMinute), price: String(g.price) }));
}

/** Una cancha nueva copia deporte, duración, horarios y precios de la última: en un club suelen ser iguales. */
export function toCourtForm(court: PanelCourt | undefined, last: PanelCourt | undefined, count: number): CourtForm {
  const base = court ?? last;
  const schedule = base ? groupRules(base.priceRules) : [];
  return {
    name: court?.name ?? `Cancha ${count + 1}`,
    description: court?.description ?? '',
    sportCode: base?.sportCode ?? 'futbol5',
    slotMinutes: base?.slotMinutes ?? 60,
    active: court?.active ?? true,
    schedule: schedule.length ? schedule : [EMPTY_BLOCK],
  };
}

export const toCourtInput = (v: CourtValues): CourtInput => ({
  name: v.name,
  description: v.description || undefined,
  sportCode: v.sportCode,
  slotMinutes: v.slotMinutes,
  schedule: v.schedule.map((b) => ({
    days: b.days,
    startMinute: toMinutes(b.from),
    endMinute: toMinutes(b.to) || 1440,
    price: b.price,
  })),
});
