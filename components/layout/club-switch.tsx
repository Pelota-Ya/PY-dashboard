'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronsUpDown } from 'lucide-react';
import Link from 'next/link';
import { authService } from '@/lib/services/panel.service';
import { SkeletonText } from '@/components/ui-pasto';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';

/**
 * Nombre del club. Si el usuario maneja más de uno, es un link a /clubes para cambiar; si no, solo texto.
 */
export function ClubSwitch({ name, className }: { name?: string; className?: string }) {
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me, staleTime: 5 * 60_000 });
  // Hasta hidratar se ignora la caché: si `me` llegó antes, el alto del skeleton no coincidiría con el HTML del server.
  const hydrated = useHydrated();
  // Sin nombre todavía (el club está cargando): el renglón ya ocupa su lugar (el alto del link si maneja varios).
  if (name === undefined)
    return (
      <p className={cn(hydrated && (me.data?.clubs.length ?? 0) >= 2 && 'flex min-h-11 items-center', className)}>
        <SkeletonText />
      </p>
    );
  // '' = no se pudo cargar el club: el aviso de error lo muestra la pantalla, acá no queda nada latiendo.
  if (!name) return null;
  if ((me.data?.clubs.length ?? 0) < 2) return <p className={className}>{name}</p>;
  return (
    <Link
      href="/clubes"
      aria-label={`${name}. Cambiar de club`}
      className={cn('inline-flex min-h-11 items-center gap-1 underline-offset-2 hover:underline', className)}
    >
      <span className="min-w-0">{name}</span>
      <ChevronsUpDown className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}
