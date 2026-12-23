export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/** Ya se está yendo al login (por cerrar sesión o por un 401): los 401 que lleguen después no pisan esa navegación. */
let leaving = false;
export function goToLogin(url: string) {
  if (leaving) return;
  leaving = true;
  window.location.assign(url);
}

type ApiInit = RequestInit & { timeoutMs?: number };

/**
 * Único punto de acceso HTTP a pelota-ya-api. La sesión viaja en la cookie httpOnly que setea la API
 * (credentials: 'include'); el dashboard nunca ve ni guarda el token.
 */
export async function api<T>(path: string, { timeoutMs = 10_000, signal, ...init }: ApiInit = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'CONFIG', 'Falta NEXT_PUBLIC_API_URL en el .env.local.');
  const timeout = AbortSignal.timeout(timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      credentials: 'include',
      // Solo con cuerpo JSON: en un GET ese header obliga al navegador a un preflight CORS (un viaje más con señal
      // mala), y con un FormData (fotos) el navegador tiene que poner el suyo, con el separador del multipart.
      headers: { ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
    });
  } catch (e) {
    if (timeout.aborted) throw new ApiError(0, 'TIMEOUT', 'Está tardando más de lo normal. Probá de nuevo.');
    if (signal?.aborted) throw e;
    throw new ApiError(0, 'NETWORK', 'No hay conexión. Revisá tu internet y probá de nuevo.');
  }
  if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/login')) {
    // `sesion=vencida`: el login explica por qué volvió a pedir la contraseña.
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    goToLogin(`/login?next=${next}&sesion=vencida`);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.code ?? 'UNKNOWN', body.message ?? 'Algo salió mal. Probá de nuevo.');
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
