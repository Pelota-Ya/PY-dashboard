/**
 * Destino seguro para ?next= después del login: solo rutas del propio panel (evita open redirect).
 * El navegador normaliza "/\evil.com" o "/\t/evil.com" a "//evil.com": se resuelve igual que él y se compara el origen.
 */
export function safeNext(
  next: string | null,
  origin = typeof window === 'undefined' ? '' : window.location.origin,
): string | null {
  if (!next || !origin) return null;
  try {
    const url = new URL(next, origin);
    return url.origin === origin ? url.pathname + url.search : null;
  } catch {
    return null;
  }
}
