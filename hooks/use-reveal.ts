import { useEffect, useRef } from 'react';

/**
 * Para las confirmaciones que aparecen en lugar de un botón ("¿Rechazar…?"): al abrirse quedan a la vista y el foco
 * va a la opción segura ("No, volver"). En un celular chico aparecían debajo del borde y parecía que el toque no hizo nada.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(open: boolean) {
  const box = useRef<T>(null);
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    safe.current?.focus({ preventScroll: true });
  }, [open]);
  return { box, safe };
}
