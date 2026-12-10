import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * false en el server y durante la hidratación, true después. Para lo que depende de datos del cliente (así el HTML
 * coincide) y para no dejar enviar un formulario antes de que cargue el JS (el envío nativo recarga y borra todo).
 */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
