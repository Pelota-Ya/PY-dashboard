/** Link de WhatsApp a ese número con el mensaje ya escrito. null si el número no está o está incompleto. */
export function whatsappUrl(phone: string | undefined, text: string): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Web del club para el jugador: la misma que muestra la pantalla Club. */
export const clubUrl = (slug: string) => `https://pelotaya.com.ar/${slug}`;

/**
 * WhatsApp a un jugador con el aviso ya escrito y, al final, el link del club: así lo tiene en el chat para la próxima
 * reserva aunque la respuesta automática de WhatsApp no le vuelva a salir. Sin slug (el club no cargó), sin link.
 */
export function playerWhatsappUrl(phone: string | undefined, text: string, slug: string | undefined) {
  return whatsappUrl(phone, slug ? `${text}\n\nPara reservar otro turno: ${clubUrl(slug)}` : text);
}

/**
 * WhatsApp del equipo de Pelota Ya, para que el club nos escriba (contraseña olvidada, usuario sin club).
 * Se carga al deployar (ver PENDIENTES.md): sin número no hay link, queda el texto.
 * Referencia literal: Next reemplaza NEXT_PUBLIC_* al compilar solo si aparece así.
 */
export const SUPPORT_WHATSAPP = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;

/** "Hola Rodrigo, te escribimos de Club Los Aromos." Si el nombre del club no cargó, "del club" (el link igual sirve). */
const greeting = (customerName: string, clubName: string) =>
  `Hola ${customerName.trim().split(/\s+/)[0]}, te escribimos ${clubName ? `de ${clubName}` : 'del club'}.`;

/** Datos del turno para el mensaje: día y hora ya en la zona del club ("mar 2/12", "21:00"). */
export interface CancelNoticeInput {
  customerName: string;
  clubName: string;
  day: string;
  time: string;
  courtName: string;
}

/**
 * Mensaje para avisarle al jugador que el club canceló (o no aprobó) su turno, así no se presenta igual.
 * Lo manda el encargado desde su WhatsApp: el texto es editable antes de enviarlo.
 */
export function cancelNotice(kind: 'cancelled' | 'rejected', t: CancelNoticeInput): string {
  const hi = greeting(t.customerName, t.clubName);
  const turn = `del ${t.day} a las ${t.time} en la ${t.courtName}`;
  return kind === 'cancelled'
    ? `${hi} Tuvimos que cancelar tu turno ${turn}. Disculpá las molestias. Si querés, te buscamos otro horario.`
    : `${hi} No pudimos confirmar tu reserva ${turn}, así que el horario quedó libre. Si querés, te buscamos otro.`;
}

/**
 * Varios turnos cancelados del mismo jugador (lluvia de varios días, vacaciones): un solo mensaje con todos.
 * Con uno solo, el mismo mensaje de siempre.
 */
export function cancelNoticeMany(t: {
  customerName: string;
  clubName: string;
  turns: { day: string; time: string; courtName: string }[];
}): string {
  if (t.turns.length === 1) return cancelNotice('cancelled', { ...t, ...t.turns[0] });
  const hi = greeting(t.customerName, t.clubName);
  return `${hi} Tuvimos que cancelar tus turnos ${turnList(t.turns)}. Disculpá las molestias. Si querés, te buscamos otros horarios.`;
}

/** "del mar 1/12 a las 21:00 en la Cancha 2 y del jue 3/12 a las 20:00 en la Cancha 1" */
function turnList(turns: { day: string; time: string; courtName: string }[]): string {
  const list = turns.map((x) => `del ${x.day} a las ${x.time} en la ${x.courtName}`);
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`;
}

/**
 * Se terminó el turno fijo del jugador (se borró la cancha): lo dice así, sin listar cada fecha, para que no entienda
 * que la semana siguiente vuelve a jugar. Si además tenía turnos sueltos, van en el mismo mensaje,
 * y también las fechas que siguen en pie porque se habían pasado a otra cancha (`kept`).
 */
export function recurringEndedNotice(t: {
  customerName: string;
  clubName: string;
  /** `days`: "de los martes" o "del 1º y 2º martes de cada mes" (`ofDays`); `from`, la primera fecha que ya no se juega ("mar 22/12"). */
  ended: {
    days: string;
    time: string;
    courtName: string;
    from: string;
    /** Ya se había pasado a otra cancha desde esa fecha ("dom 7/3"). */
    continues?: { courtName: string; from: string } | null;
  }[];
  turns: { day: string; time: string; courtName: string }[];
  kept: { day: string; time: string; courtName: string }[];
}): string {
  const one = t.ended.length === 1;
  const slots = t.ended.map(
    (e) => `${e.days} a las ${e.time} en la ${e.courtName}${one ? '' : ` (desde el ${e.from})`}`,
  );
  const list = one ? slots[0] : `${slots.slice(0, -1).join(', ')} y ${slots.at(-1)}`;
  const loose = t.turns.length
    ? ` También cancelamos ${t.turns.length === 1 ? 'tu turno' : 'tus turnos'} ${turnList(t.turns)}.`
    : '';
  const kept = t.kept.length
    ? ` ${t.kept.length === 1 ? 'Tu turno' : 'Tus turnos'} ${turnList(t.kept)} ${t.kept.length === 1 ? 'sigue' : 'siguen'} en pie.`
    : '';
  const continues = t.ended
    .flatMap((e) => e.continues ?? [])
    .map((c) => ` Desde el ${c.from}, tu turno fijo sigue en la ${c.courtName}, como habíamos quedado.`)
    .join('');
  return (
    `${greeting(t.customerName, t.clubName)} Tuvimos que dar de baja ${one ? 'tu turno fijo' : 'tus turnos fijos'} ${list}, ` +
    `así que ya no ${one ? `corre desde el ${t.ended[0].from}` : 'corren'}.${loose}${kept}${continues} Disculpá las molestias. ` +
    `Si querés, te buscamos ${one && !loose ? 'otro horario' : 'otros horarios'}.`
  );
}

/** El club dio de baja un turno fijo desde el panel; casi siempre lo pidió el jugador, así que sin disculpas. */
export function recurringCancelledNotice(t: {
  customerName: string;
  clubName: string;
  weekday: string;
  time: string;
  courtName: string;
  from: string;
}): string {
  return (
    `${greeting(t.customerName, t.clubName)} Dimos de baja tu turno fijo de los ${t.weekday} a las ${t.time} ` +
    `en la ${t.courtName}, así que ya no corre desde el ${t.from}.`
  );
}

/** Datos del pedido de turno fijo para el mensaje, ya en la zona del club ("martes", "21:00", "mar 8/12"). */
export interface RecurringNoticeInput {
  customerName: string;
  clubName: string;
  weekday: string;
  time: string;
  day: string;
}

/**
 * Respuesta al pedido de turno fijo que hizo el jugador por la web. Si no se aprueba, le aclara que la reserva de ese
 * día sigue en pie (no es una cancelación).
 */
export function recurringNotice(kind: 'approved' | 'rejected', t: RecurringNoticeInput): string {
  const hi = `Hola ${t.customerName.trim().split(/\s+/)[0]}, te escribimos de ${t.clubName}.`;
  const slot = `los ${t.weekday} a las ${t.time}`;
  return kind === 'approved'
    ? `${hi} ¡Listo! Te dejamos fijo ${slot}, empezando el ${t.day}. Si alguna semana no pueden venir, avisanos.`
    : `${hi} Por ahora no podemos dejarte fijo ${slot}, pero tu turno del ${t.day} sigue en pie. Si querés, vemos otro horario.`;
}

/** Invitación a un encargado: el link para elegir su contraseña y con qué email entra después. */
export function staffInviteNotice(t: { name: string; clubName: string; link: string; email: string }): string {
  return (
    `Hola ${t.name.trim().split(/\s+/)[0]}, te sumamos al equipo de ${t.clubName} en Pelota Ya. ` +
    `Elegí tu contraseña en este link (vence en 3 días y sirve una vez): ${t.link} ` +
    `Después entrás al panel con tu email ${t.email}.`
  );
}

/** Cambió el horario de un turno fijo: desde cuándo y cómo queda ("todos los lunes a las 22:00"). */
export function recurringChangeNotice(t: {
  customerName: string;
  clubName: string;
  from: string;
  repeat: string;
  time: string;
  courtName: string;
}): string {
  return (
    `Hola ${t.customerName.trim().split(/\s+/)[0]}, te escribimos de ${t.clubName}. ` +
    `Desde el ${t.from}, tu turno fijo pasa a ser ${t.repeat} a las ${t.time} en ${t.courtName}. Cualquier cosa, avisanos.`
  );
}

/** Se cambió el día, la hora o la cancha de un turno suelto. */
export function bookingChangeNotice(t: CancelNoticeInput): string {
  return (
    `${greeting(t.customerName, t.clubName)} ` +
    `Cambiamos tu turno: ahora es el ${t.day} a las ${t.time} en ${t.courtName}.`
  );
}

/** Cambió una sola fecha de un turno fijo. */
export function dateChangeNotice(t: CancelNoticeInput & { newDay?: string }): string {
  // Pasado a la madrugada de esa noche ya es el día siguiente: se dice cuál.
  const when = t.newDay && t.newDay !== t.day ? `pasa al ${t.newDay}` : 'va';
  return (
    `Hola ${t.customerName.trim().split(/\s+/)[0]}, te escribimos de ${t.clubName}. ` +
    `Solo por esta vez, tu turno del ${t.day} ${when} a las ${t.time} en ${t.courtName}. Los demás siguen igual.`
  );
}
