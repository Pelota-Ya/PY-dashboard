'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

/** Un dato para transferir (alias, CBU) con botón para copiarlo. */
export function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Sin permiso para el portapapeles: el dato queda a la vista para copiarlo a mano.
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 border-t py-2 first:border-t-0">
      <div className="min-w-0">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        <p className="font-bold break-all">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-live="polite"
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-primary hover:bg-muted [&_svg]:size-4"
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? 'Copiado' : 'Copiar'}
        <span className="sr-only"> {label}</span>
      </button>
    </div>
  );
}
