'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

let seq = 0;
/** Hojas abiertas ahora. Una entrada del historial de una hoja que ya se cerró se reusa (no se apilan entradas). */
const open = new Set<number>();

/**
 * El "Atrás" del celular cierra la hoja en vez de salir de la pantalla: al abrirse agrega una entrada al historial
 * (misma URL) y, al volver de ella, llama a onClose. Si la hoja no se cerró (el encargado eligió no salir), la vuelve
 * a agregar. Si se cerró por otro lado (X, Esc, guardar), saca su entrada.
 */
function useBackCloses(closeRef: React.RefObject<() => void>) {
  useEffect(() => {
    const id = ++seq;
    open.add(id);
    const mine = () => ({ ...window.history.state, cySheet: id });
    const top = window.history.state?.cySheet;
    if (typeof top === 'number' && !open.has(top)) window.history.replaceState(mine(), '');
    else window.history.pushState(mine(), '');
    let popped = false;
    const onPop = () => {
      if (window.history.state?.cySheet === id) return;
      popped = true;
      closeRef.current();
      // Si sigue abierta (canceló el "¿Salir igual?"), recupera su entrada.
      setTimeout(() => {
        if (!open.has(id)) return;
        popped = false;
        window.history.pushState(mine(), '');
      });
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      open.delete(id);
      // Después del commit: si en el mismo momento se abrió otra hoja, ya reusó esta entrada y no hay que volver.
      setTimeout(() => {
        if (!popped && window.history.state?.cySheet === id) window.history.back();
      });
    };
  }, [closeRef]);
}

/** Pantalla completa en el celular / diálogo centrado en desktop. Esc o tocar afuera cierra; el foco entra al abrir. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // El último onClose en un ref: quien la usa suele pasar una función nueva en cada render, y si el efecto dependiera
  // de ella movería el foco en cada tecla (se perdía lo que se tipeaba en el formulario).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useBackCloses(closeRef);
  // Solo al abrir y al cerrar: el foco entra a la hoja y después vuelve a donde estaba.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current();
      // El Tab no sale de la hoja: del último foco vuelve al primero (y al revés con Shift).
      if (e.key !== 'Tab' || !ref.current) return;
      const focusables = ref.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !ref.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-[#0a140e]/45" onClick={() => closeRef.current()} aria-hidden />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative h-dvh w-full overflow-y-auto bg-card px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:h-auto md:max-h-[92dvh] md:max-w-lg md:rounded-[26px] md:pt-5 md:pb-6"
      >
        {/* Fijo en el celular: la hoja ocupa toda la pantalla y la X es la única salida a la vista. */}
        <div className="sticky top-0 z-10 -mx-5 mb-3 flex items-center justify-between gap-3 bg-card px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 md:static md:mx-0 md:px-0 md:pt-0 md:pb-0">
          <h2 className="text-[26px] font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-11 shrink-0 place-items-center rounded-xl border"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
