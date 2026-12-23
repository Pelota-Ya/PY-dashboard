'use client';

import { useRef } from 'react';
import { Button } from '@/components/ui-pasto';
import { ACCEPTED_TYPES } from '@/lib/club-images';

/**
 * Botón que abre la galería o la cámara del celular. El input queda escondido: el botón es el que se ve y se enfoca.
 * Se vacía después de elegir, así volver a elegir la misma foto (por ejemplo, después de un error) vuelve a subirla.
 */
export function ImagePickButton({
  children,
  multiple,
  disabled,
  onPick,
  className,
}: {
  children: React.ReactNode;
  multiple?: boolean;
  disabled?: boolean;
  onPick: (files: File[]) => void;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        multiple={multiple}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) onPick(files);
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="md"
        className={className}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {children}
      </Button>
    </>
  );
}
