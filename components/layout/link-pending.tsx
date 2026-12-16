'use client';

import { useLinkStatus } from 'next/link';
import { useEffect, type Dispatch, type SetStateAction } from 'react';

/**
 * Va adentro de un `<Link>` y avisa mientras su navegación está en curso. Con señal mala el server tarda en contestar
 * (~1,4 s en 4G lento): así el menú marca la sección tocada al instante en vez de quedarse quieto.
 */
export function LinkPending({ id, setPending }: { id: string; setPending: Dispatch<SetStateAction<string | null>> }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    setPending(id);
    // Solo borra si sigue siendo la suya: si se tocó otra sección después, la marca es de esa.
    return () => setPending((current) => (current === id ? null : current));
  }, [pending, id, setPending]);
  return null;
}
