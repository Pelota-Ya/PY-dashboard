/**
 * Último club que abrió el usuario en este navegador: quien maneja dos clubes vuelve al que estaba usando.
 * Solo un id (no es dato sensible); la API igual verifica el acceso en cada pedido.
 */
const KEY = 'cy:last-club';

export function rememberClub(clubId: string) {
  try {
    localStorage.setItem(KEY, clubId);
  } catch {
    // Navegación privada o almacenamiento lleno: se pierde solo la comodidad.
  }
}

export function lastClub(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** A qué club entrar: el único, o el último usado si sigue siendo suyo. null = que elija de la lista. */
export function pickClub(clubs: { id: string }[], last: string | null): string | null {
  if (clubs.length === 1) return clubs[0].id;
  return clubs.some((c) => c.id === last) ? last : null;
}
