/**
 * WhatsApp del equipo de Cancha Ya, para que el club nos escriba (contraseña olvidada, usuario sin club).
 * Se carga al deployar (NEXT_PUBLIC_SUPPORT_WHATSAPP, ver PENDIENTES.md): sin número no hay link, queda el texto.
 */
export function supportWhatsAppUrl(phone: string | undefined, text: string): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// Referencia literal: Next reemplaza NEXT_PUBLIC_* al compilar solo si aparece así.
export const SUPPORT_WHATSAPP = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
