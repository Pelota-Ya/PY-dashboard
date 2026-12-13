import { formatTime, localDate, minutesInDay } from '@/lib/format';
import type { AgendaWeek, PanelBooking } from '@/lib/types/panel';

/** Una cancha de la semana, para los chips. */
export interface WeekCourt {
  id: string;
  name: string;
  slotMinutes: number;
}

/** Un turno o bloqueo ubicado en su día, en minutos desde las 00:00 (pasada la medianoche sigue de largo: 1470). */
export interface WeekBlock {
  booking: PanelBooking;
  from: number;
  to: number;
}

/** Un horario libre que todavía no empezó: tocarlo carga un turno ahí. */
export interface WeekFree {
  startsAt: string;
  price: number;
  from: number;
  to: number;
}

export interface AgendaWeekDay {
  date: string;
  isPast: boolean;
  isToday: boolean;
  /** Hasta qué minuto ya pasó: todo el día si es pasado, hasta ahora si es hoy, null si es futuro. Se atenúa. */
  pastUntil: number | null;
  /** Lo que abre la cancha ese día (el resto de la columna va en gris). */
  open: { from: number; to: number }[];
  blocks: WeekBlock[];
  free: WeekFree[];
}

export interface AgendaWeekGrid {
  /** Primera y última hora de la grilla (en punto): todos los días comparten las mismas filas. */
  from: number;
  to: number;
  days: AgendaWeekDay[];
}

/** Las canchas que aparecen en la semana, en el orden del club (una cancha cerrada un día puede abrir otro). */
export function weekCourts(week: AgendaWeek): WeekCourt[] {
  const seen = new Map<string, WeekCourt>();
  for (const d of week.days)
    for (const c of d.courts)
      if (!seen.has(c.id)) seen.set(c.id, { id: c.id, name: c.name, slotMinutes: c.slotMinutes });
  return [...seen.values()];
}

/** Junta los horarios seguidos en rangos abiertos: 18–19, 19–20 y 21–22 → 18–20 y 21–22. */
function mergeRanges(ranges: { from: number; to: number }[]) {
  const out: { from: number; to: number }[] = [];
  for (const r of [...ranges].sort((a, b) => a.from - b.from)) {
    const last = out.at(-1);
    if (last && r.from <= last.to) last.to = Math.max(last.to, r.to);
    else out.push({ from: r.from, to: r.to });
  }
  return out;
}

/**
 * La semana de una cancha para la vista Semana de la Agenda. No calcula disponibilidad: lo abierto y lo libre salen de
 * los horarios (`slots`) que manda la API para cada día, y los turnos, de sus reservas. Las canceladas no se muestran.
 * Un día es la jornada del club, como en el Día: el turno de las 00:30 de una franja nocturna queda al final del día
 * anterior.
 */
export function agendaWeekGrid(week: AgendaWeek, courtId: string, now: Date, today: string): AgendaWeekGrid {
  const tz = week.timezone;
  const days = week.days.map((d): AgendaWeekDay => {
    const court = d.courts.find((c) => c.id === courtId);
    const slots = (court?.slots ?? []).map((s) => ({
      ...s,
      from: minutesInDay(s.startsAt, d.date, tz),
      to: minutesInDay(s.endsAt, d.date, tz),
    }));
    const blocks = d.bookings
      .filter((b) => b.courtId === courtId && b.status !== 'cancelled')
      .map((b) => ({ booking: b, from: minutesInDay(b.startsAt, d.date, tz), to: minutesInDay(b.endsAt, d.date, tz) }))
      .sort((a, b) => a.from - b.from);
    const isPast = d.date < today;
    const isToday = d.date === today;
    return {
      date: d.date,
      isPast,
      isToday,
      pastUntil: isPast ? Infinity : isToday ? minutesInDay(now.toISOString(), d.date, tz) : null,
      open: mergeRanges(slots),
      blocks,
      // Mismo criterio que el Día: un hueco que ya empezó no sirve para cargar.
      free: isPast
        ? []
        : slots
            .filter((s) => s.free && new Date(s.startsAt) >= now)
            .map((s) => ({ startsAt: s.startsAt, price: s.price, from: s.from, to: s.to })),
    };
  });

  const starts = days.flatMap((d) => [...d.open.map((o) => o.from), ...d.blocks.map((b) => b.from)]);
  const ends = days.flatMap((d) => [...d.open.map((o) => o.to), ...d.blocks.map((b) => b.to)]);
  if (starts.length === 0) return { from: 0, to: 0, days };
  return {
    from: Math.floor(Math.min(...starts) / 60) * 60,
    to: Math.ceil(Math.max(...ends) / 60) * 60,
    days,
  };
}

const shortMonth = (date: string) =>
  new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

/**
 * Título de la semana: "7–13 dic", o "28 dic – 3 ene" si cruza de mes. Con el año si no es el de hoy ("13–19 dic
 * 2027"): se navega un año para cada lado y sin el año no se sabe cuál es.
 */
export function weekTitle(from: string, to: string, today: string): string {
  const [a, b] = [Number(from.slice(8)), Number(to.slice(8))];
  const range =
    from.slice(0, 7) === to.slice(0, 7)
      ? `${a}–${b} ${shortMonth(to)}`
      : `${a} ${shortMonth(from)} – ${b} ${shortMonth(to)}`;
  const year = today.slice(0, 4);
  return from.slice(0, 4) === year && to.slice(0, 4) === year ? range : `${range} ${to.slice(0, 4)}`;
}

/**
 * Lo que precarga "Nuevo" al tocar un hueco: la fecha real del turno, no la de la jornada (el hueco de las 00:30 de una
 * franja del viernes es el sábado 00:30), como al tocar un hueco en el Día.
 */
export function freePrefill(courtId: string, free: Pick<WeekFree, 'startsAt' | 'price'>, tz: string) {
  return { courtId, date: localDate(free.startsAt, tz), time: formatTime(free.startsAt, tz), price: free.price };
}
