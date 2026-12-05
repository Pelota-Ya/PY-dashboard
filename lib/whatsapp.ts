/** Link de WhatsApp a ese número con el mensaje ya escrito. null si el número no está o está incompleto. */
export function whatsappUrl(phone: string | undefined, text: string): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * WhatsApp del equipo de Cancha Ya, para que el club nos escriba (contraseña olvidada, usuario sin club).
 * Se carga al deployar (ver PENDIENTES.md): sin número no hay link, queda el texto.
 * Referencia literal: Next reemplaza NEXT_PUBLIC_* al compilar solo si aparece así.
 */
export const SUPPORT_WHATSAPP = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;

/** Datos del turno para el mensaje: día y hora ya en la zona del club ("mar 2/12", "21:00"). */
export interface CancelNoticeInput {
  customerName: string;
  /** null si todavía no cargó: "te escribimos del club". */
  clubName: string | null;
  day: string;
  time: string;
  courtName: string;
}

/**
 * Mensaje para avisarle al jugador que el club canceló (o no aprobó) su turno, así no se presenta igual.
 * Lo manda el encargado desde su WhatsApp: el texto es editable antes de enviarlo.
 */
export function cancelNotice(kind: 'cancelled' | 'rejected', t: CancelNoticeInput): string {
  const from = t.clubName ? `de ${t.clubName}` : 'del club';
  const hi = `Hola ${t.customerName.trim().split(/\s+/)[0]}, te escribimos ${from}.`;
  // "en Pádel 1", no "en la Pádel 1": el nombre de la cancha lo elige el club.
  const turn = `del ${t.day} a las ${t.time} en ${t.courtName}`;
  return kind === 'cancelled'
    ? `${hi} Tuvimos que cancelar tu turno ${turn}. Disculpá las molestias. Si querés, te buscamos otro horario.`
    : `${hi} No pudimos confirmar tu reserva ${turn}, así que el horario quedó libre. Si querés, te buscamos otro.`;
}
