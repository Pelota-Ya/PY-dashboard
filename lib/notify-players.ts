/** Un turno cancelado de un jugador, para avisarle por WhatsApp. */
export interface PlayerToNotify {
  id: string;
  name: string;
  phone: string;
  startsAt: string;
  courtName: string;
}

/** Un turno fijo que se termina (se borró la cancha). */
export interface EndedRecurring {
  id: string;
  name: string;
  phone: string;
  courtName: string;
  dayOfWeek: number;
  startMinute: number;
  weeksOfMonth: number[];
  /** Primera fecha que ya no se juega (YYYY-MM-DD, en la zona del club). */
  from: string;
  /** Fechas suyas que siguen en pie, en otra cancha. */
  kept: { startsAt: string; courtName: string }[];
  /** Desde esa fecha (YYYY-MM-DD) sigue en otra cancha. */
  continues: { courtName: string; from: string } | null;
}

export interface PlayersToNotify {
  turns: PlayerToNotify[];
  ended: EndedRecurring[];
}

/** Lo de un mismo teléfono junto: un solo WhatsApp por jugador. */
export interface PlayerNotice extends PlayersToNotify {
  phone: string;
  name: string;
}

/** Agrupa por teléfono, con los turnos y los turnos fijos de cada jugador en orden de fecha. */
export function groupByPhone({ turns, ended }: PlayersToNotify): PlayerNotice[] {
  const byPhone = new Map<string, PlayerNotice>();
  const group = (p: { phone: string; name: string }) => {
    const g = byPhone.get(p.phone) ?? { phone: p.phone, name: p.name, turns: [], ended: [] };
    byPhone.set(p.phone, g);
    return g;
  };
  for (const e of [...ended].sort((a, b) => a.from.localeCompare(b.from))) group(e).ended.push(e);
  for (const t of [...turns].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) group(t).turns.push(t);
  return [...byPhone.values()];
}
