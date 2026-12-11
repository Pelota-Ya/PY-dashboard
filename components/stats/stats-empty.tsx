'use client';

import { BarChart3, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui-pasto';

/**
 * Período sin reservas (ni en el anterior): qué va a ver acá y el link para la respuesta automática de WhatsApp.
 * No dice "todavía": el club puede tener reservas en otro período.
 */
export function StatsEmpty({ slug, period }: { slug: string | undefined; period: string }) {
  const [copied, setCopied] = useState(false);
  // El mismo link que muestra la pantalla Club.
  const url = slug ? `https://pelotaya.com.ar/${slug}` : null;
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sin permiso para el portapapeles: el link queda escrito abajo para copiarlo a mano.
    }
  };
  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-3 text-center">
      <span className="grid size-20 place-items-center rounded-3xl bg-secondary text-primary">
        <BarChart3 className="size-10" aria-hidden />
      </span>
      <h2 className="text-[26px] font-bold">Sin reservas: {period.toLowerCase()}</h2>
      <p className="text-muted-foreground">
        Cuando entren reservas vas a ver acá cómo se llenan tus canchas. Probá con otro período o compartí tu link para
        que reserven solos.
      </p>
      {url && (
        <>
          <Button size="md" onClick={() => void copy()} aria-live="polite">
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}{' '}
            {copied ? 'Link copiado' : 'Copiar el link del club'}
          </Button>
          <p className="text-[13px] break-all text-muted-foreground">
            {url.replace(/^https?:\/\//, '')} · ponelo en la respuesta automática de WhatsApp
          </p>
        </>
      )}
    </div>
  );
}
