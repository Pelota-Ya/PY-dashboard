'use client';

import { ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';

/**
 * "Deslizá: empezaron". En el celular hay que deslizar: evita marcarlo con un toque sin querer al scrollear la agenda.
 * Con mouse, teclado o lector de pantalla un click alcanza: nadie queda afuera por no poder arrastrar.
 */
export function SlideToStart({ onStart, disabled }: { onStart: () => void; disabled?: boolean }) {
  const track = useRef<HTMLButtonElement>(null);
  const startX = useRef<number | null>(null);
  // Cómo empezó el último gesto: un toque con el dedo (sin deslizar) no marca nada; un click de mouse sí.
  const pointer = useRef<string | null>(null);
  const dragged = useRef(false);
  const [dx, setDx] = useState(0);
  const max = () => (track.current?.clientWidth ?? 0) - 48;

  const end = () => {
    if (startX.current !== null && dx >= max() * 0.8) onStart();
    startX.current = null;
    setDx(0);
  };

  return (
    <button
      ref={track}
      type="button"
      disabled={disabled}
      aria-label="Marcar que empezaron (deslizá hacia la derecha)"
      onClick={() => {
        const finger = pointer.current === 'touch' || pointer.current === 'pen';
        if (!finger && !dragged.current) onStart();
        pointer.current = null;
        dragged.current = false;
      }}
      onPointerDown={(e) => {
        pointer.current = e.pointerType;
        dragged.current = false;
        startX.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (startX.current === null) return;
        const d = e.clientX - startX.current;
        if (Math.abs(d) > 4) dragged.current = true;
        setDx(Math.min(max(), Math.max(0, d)));
      }}
      onPointerUp={end}
      onPointerCancel={() => {
        startX.current = null;
        setDx(0);
      }}
      className="@container relative mt-2 flex h-12 w-full touch-pan-y items-center overflow-hidden rounded-full border-[1.5px] border-slot-free-border bg-secondary select-none disabled:opacity-50"
    >
      <span
        className="absolute left-0.5 grid size-11 place-items-center rounded-full bg-primary text-primary-foreground"
        style={{ transform: `translateX(${dx}px)`, transition: startX.current === null ? 'transform .2s' : 'none' }}
        aria-hidden
      >
        <ChevronRight className="size-5" />
      </span>
      <span className="flex-1 pr-2 pl-12 text-center text-sm font-bold text-primary" aria-hidden>
        Deslizá: empezaron <span className="opacity-50 @max-[230px]:hidden">›››</span>
      </span>
    </button>
  );
}
