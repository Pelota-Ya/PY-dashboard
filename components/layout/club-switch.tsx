'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronsUpDown } from 'lucide-react';
import Link from 'next/link';
import { authService } from '@/lib/services/panel.service';
import { SkeletonText } from '@/components/ui-pasto';

/**
 * Nombre del club. Si el usuario maneja más de uno, es un link a /clubes para cambiar; si no, solo texto.
 * Las tres formas miden un renglón: el link agranda su zona táctil a 44 px casi todo hacia arriba (donde está el margen
 * de la pantalla, no el título) sin ocupar más lugar, así el encabezado no salta cuando llega el club o se sabe cuántos maneja.
 */
export function ClubSwitch({ name, className }: { name?: string; className?: string }) {
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me, staleTime: 5 * 60_000 });
  // Sin nombre todavía (el club está cargando): el renglón ya ocupa su lugar.
  if (name === undefined)
    return (
      <p className={className}>
        <SkeletonText />
      </p>
    );
  // '' = no se pudo cargar el club: el aviso de error lo muestra la pantalla, acá no queda nada latiendo.
  if (!name) return null;
  if ((me.data?.clubs.length ?? 0) < 2) return <p className={className}>{name}</p>;
  return (
    <p className={className}>
      <Link
        href="/clubes"
        aria-label={`${name}. Cambiar de club`}
        className="relative inline-flex items-center gap-1 underline-offset-2 before:absolute before:inset-x-0 before:top-[calc(100%-2.5rem)] before:-bottom-1 hover:underline"
      >
        <span className="min-w-0">{name}</span>
        <ChevronsUpDown className="size-4 shrink-0" aria-hidden />
      </Link>
    </p>
  );
}
