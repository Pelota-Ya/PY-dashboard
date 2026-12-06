import { useEffect, useState } from 'react';

/**
 * La hora actual, que se renueva cada `intervalMs` (los contadores de los turnos se re-dibujan solos). Con null no
 * se renueva: en un día que no es hoy no hace falta re-dibujar.
 */
export function useNow(intervalMs: number | null) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (intervalMs === null) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
