import { type RefObject, useLayoutEffect, useState } from 'react';

/**
 * Cuántos píxeles hay desde donde empieza un elemento hasta el final de la ventana (menos `margin`), para que ocupe
 * justo lo que queda de pantalla. null hasta que se mide. Se vuelve a medir si cambia la ventana o lo de arriba.
 */
export function useRoomBelow(ref: RefObject<HTMLElement | null>, margin: number) {
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (el) setRoom(Math.floor(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - margin));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    // El body tiene alto mínimo: si se achica lo que está arriba del elemento, solo se entera el contenedor.
    if (ref.current?.parentElement) observer.observe(ref.current.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, margin]);
  return room;
}
