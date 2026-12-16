import { useState } from 'react';
import type { PanelBooking } from '@/lib/types/panel';

/**
 * El turno abierto en el detalle, aunque ya no esté en la agenda que se está mirando: si se pasó a otro día, la hoja
 * sigue abierta para mostrar "Listo" y el aviso por WhatsApp en vez de cerrarse sola al refrescarse la agenda.
 */
export function useKeptBooking(id: string | null, found: PanelBooking | null | undefined): PanelBooking | null {
  const [kept, setKept] = useState<PanelBooking | null>(null);
  if (found && found !== kept) setKept(found);
  if (!id) return null;
  return found ?? (kept?.id === id ? kept : null);
}
