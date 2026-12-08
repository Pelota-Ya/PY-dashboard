'use client';

import { useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

const PREFIX = 'cy-draft:';

/**
 * Borrador de un formulario de ALTA en sessionStorage (dura lo que la pestaña): si el encargado cierra la hoja o toca
 * "Atrás", al volver a abrirla sigue donde estaba. Solo altas: en una edición, un borrador viejo pisaría cambios
 * nuevos de otro. `key` null = sin borrador. `adapt` ajusta lo guardado a lo de ahora (cancha borrada, hueco tocado).
 */
export function useDraft<T extends FieldValues, R>(
  key: string | null,
  form: UseFormReturn<T, unknown, R>,
  adapt?: (saved: T) => T,
) {
  const [restored, setRestored] = useState(false);
  const adaptRef = useRef(adapt);
  useEffect(() => {
    if (!key) return;
    const raw = sessionStorage.getItem(PREFIX + key);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as T;
        form.reset(adaptRef.current ? adaptRef.current(saved) : saved, { keepDefaultValues: true });
        setRestored(true);
      } catch {
        sessionStorage.removeItem(PREFIX + key);
      }
    }
    return form.subscribe({
      formState: { values: true, isDirty: true },
      callback: ({ values, isDirty }) => {
        if (isDirty) sessionStorage.setItem(PREFIX + key, JSON.stringify(values));
        else sessionStorage.removeItem(PREFIX + key);
      },
    });
  }, [key, form]);

  const clear = () => {
    if (key) sessionStorage.removeItem(PREFIX + key);
  };
  return {
    restored,
    /** Al guardar: el borrador ya no hace falta. */
    clear,
    /** "Descartar": vuelve al formulario vacío (o con el hueco que se tocó). */
    discard: () => {
      clear();
      form.reset();
      setRestored(false);
    },
  };
}
