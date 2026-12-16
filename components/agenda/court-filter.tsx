'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Chip } from '@/components/ui-pasto';
import { cn } from '@/lib/utils';

/**
 * Chips de cancha (Todas, Cancha 1…) sin barra de scroll: si no entran, ‹ › pasan a las siguientes. Con el dedo
 * también se deslizan de costado.
 */
export function CourtFilter({
  courts,
  value,
  onChange,
}: {
  courts: { id: string; name: string }[];
  value: string | null;
  onChange: (courtId: string | null) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    // 1 px de margen: con zoom el scroll queda en fracciones y nunca llega justo al final.
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => resize.disconnect();
  }, [measure, courts]);

  /** Una "página": lo que se ve, menos un chip, para que el último visible siga a la vista y no se pierda el hilo. */
  const page = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * Math.max(el.clientWidth - 96, 96), behavior: reduce ? 'auto' : 'smooth' });
  };
  const overflow = !(edges.start && edges.end);

  return (
    <div className="mt-3 flex items-center gap-1">
      {overflow && (
        <PageButton label="Ver canchas anteriores" disabled={edges.start} onClick={() => page(-1)}>
          <ChevronLeft className="size-5" aria-hidden />
        </PageButton>
      )}
      <div
        ref={row}
        role="group"
        aria-label="Filtrar por cancha"
        onScroll={measure}
        className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Chip active={value === null} onClick={() => onChange(null)}>
          Todas
        </Chip>
        {courts.map((c) => (
          <Chip key={c.id} active={value === c.id} onClick={() => onChange(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
      {overflow && (
        <PageButton label="Ver más canchas" disabled={edges.end} onClick={() => page(1)}>
          <ChevronRight className="size-5" aria-hidden />
        </PageButton>
      )}
    </div>
  );
}

function PageButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] bg-card',
        'disabled:opacity-35 enabled:hover:bg-muted',
      )}
    >
      {children}
    </button>
  );
}
