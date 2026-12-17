/** Un turno cancelado de un jugador, para avisarle por WhatsApp. */
export interface PlayerToNotify {
  id: string;
  name: string;
  phone: string;
  startsAt: string;
  courtName: string;
  /** Es una fecha de este turno fijo, que se termina (se borró la cancha). */
  endedRecurringId?: string;
}

interface NoticeTurn {
  id: string;
  startsAt: string;
  courtName: string;
}

/** Los turnos de un mismo teléfono juntos: un solo WhatsApp por jugador, con sus turnos en orden. */
export interface PlayerNotice {
  phone: string;
  name: string;
  turns: NoticeTurn[];
  /** Turnos fijos que se terminan: uno por turno fijo (no por fecha), con la primera fecha que ya no se juega. */
  ended: NoticeTurn[];
}

export function groupByPhone(players: PlayerToNotify[]): PlayerNotice[] {
  const byPhone = new Map<string, PlayerNotice>();
  // En orden de fecha: los grupos salen por su primer turno y cada turno fijo se queda con su primera fecha.
  for (const p of [...players].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const g = byPhone.get(p.phone) ?? { phone: p.phone, name: p.name, turns: [], ended: [] };
    byPhone.set(p.phone, g);
    const turn = { id: p.endedRecurringId ?? p.id, startsAt: p.startsAt, courtName: p.courtName };
    if (!p.endedRecurringId) g.turns.push(turn);
    else if (!g.ended.some((e) => e.id === p.endedRecurringId)) g.ended.push(turn);
  }
  return [...byPhone.values()];
}
