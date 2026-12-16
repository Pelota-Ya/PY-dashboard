import { useSyncExternalStore } from 'react';

// El `md` de Tailwind: el mismo corte que usa el resto del panel.
const QUERY = '(min-width: 48rem)';
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/**
 * Para cuando la compu muestra OTRO componente (la grilla en vez de la lista) y tener los dos en el HTML duplicaría
 * todo. Si alcanza con cambiar estilos, usar `md:`. En el server da false.
 */
export const useIsDesktop = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
