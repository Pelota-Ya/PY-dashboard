/** Un turno cancelado de un jugador, para avisarle por WhatsApp. */
export interface PlayerToNotify {
  id: string;
  name: string;
  phone: string;
  startsAt: string;
  courtName: string;
}

/** Los turnos de un mismo teléfono juntos: un solo WhatsApp por jugador, con sus turnos en orden. */
export interface PlayerNotice {
  phone: string;
  name: string;
  turns: { id: string; startsAt: string; courtName: string }[];
}

export function groupByPhone(players: PlayerToNotify[]): PlayerNotice[] {
  const byPhone = new Map<string, PlayerNotice>();
  for (const p of players) {
    const g = byPhone.get(p.phone) ?? { phone: p.phone, name: p.name, turns: [] };
    g.turns.push({ id: p.id, startsAt: p.startsAt, courtName: p.courtName });
    byPhone.set(p.phone, g);
  }
  return [...byPhone.values()]
    .map((g) => ({ ...g, turns: [...g.turns].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) }))
    .sort((a, b) => a.turns[0].startsAt.localeCompare(b.turns[0].startsAt));
}
