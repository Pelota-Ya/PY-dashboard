'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** Hoja inferior en el celular / diálogo centrado en desktop. Esc o tocar afuera cierra; el foco entra al abrir. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // El último onClose en un ref: quien la usa suele pasar una función nueva en cada render, y si el efecto dependiera
  // de ella movería el foco en cada tecla (se perdía lo que se tipeaba en el formulario).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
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
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[26px] bg-card px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:max-w-lg md:rounded-[26px] md:pb-6"
      >
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-border md:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[26px] font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-11 place-items-center rounded-xl border"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
