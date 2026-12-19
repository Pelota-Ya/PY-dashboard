'use client';

import { useState } from 'react';
import { newUuid } from '@/lib/uuid';

const PREFIX = 'py-request-key:';

/**
 * Clave de un alta (idempotencyKey) que sobrevive como el borrador: si se corta, el encargado cierra la hoja y la
 * vuelve a abrir, el borrador vuelve con la MISMA clave y reintentar no carga el turno dos veces.
 */
export function useRequestKey(name: string) {
  const id = PREFIX + name;
  const [key, setKey] = useState(() => sessionStorage.getItem(id) ?? newUuid());
  return {
    key,
    /** Al mandar: desde acá puede haber quedado guardado aunque no llegue la respuesta. */
    keep: () => sessionStorage.setItem(id, key),
    /** Guardado, descartado o cancelado: lo próximo es un pedido nuevo. */
    renew: () => {
      sessionStorage.removeItem(id);
      setKey(newUuid());
    },
  };
}
