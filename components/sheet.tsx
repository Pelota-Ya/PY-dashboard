'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** Hoja inferior en el celular / diálogo centrado en desktop. Esc o tocar afuera cierra; el foco entra al abrir. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-[#0a140e]/45" onClick={onClose} aria-hidden />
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
            className="grid size-[42px] place-items-center rounded-xl border"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
