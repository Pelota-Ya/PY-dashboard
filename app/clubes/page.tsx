'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Skeleton } from '@/components/ui-pasto';
import { lastClub } from '@/lib/last-club';
import { authService } from '@/lib/services/panel.service';

const noop = () => () => {};

/** Para quien maneja más de un club: elegir cuál abrir. Se llega desde el nombre del club en el panel. */
export default function ChooseClub() {
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me });
  // En el server no hay localStorage: se marca el último usado recién en el navegador, sin desajuste de hidratación.
  const current = useSyncExternalStore(noop, lastClub, () => null);

  return (
    <main className="mx-auto max-w-md px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-10">
      <h1 className="text-[28px] font-bold">Elegí el club</h1>
      <p className="text-muted-foreground">Podés cambiar cuando quieras tocando el nombre del club.</p>
      {me.error && (
        <p role="alert" className="mt-5">
          {me.error.message}{' '}
          <button type="button" className="font-bold underline" onClick={() => me.refetch()}>
            Reintentar
          </button>
        </p>
      )}
      {me.isLoading && (
        <div className="mt-5 flex flex-col gap-2">
          <p role="status" className="sr-only">
            Cargando tus clubes…
          </p>
          <Skeleton className="h-[68px] rounded-[var(--radius)]" />
          <Skeleton className="h-[68px] rounded-[var(--radius)]" />
        </div>
      )}
      <ul className="mt-5 flex flex-col gap-2">
        {me.data?.clubs.map((c) => (
          <li key={c.id}>
            <Link
              href={`/${c.id}/hoy`}
              aria-current={c.id === current ? 'true' : undefined}
              className="flex min-h-16 items-center gap-3 rounded-[var(--radius)] border-[1.5px] bg-card px-4 py-3 aria-[current=true]:border-primary"
            >
              <span className="min-w-0 flex-1">
                <b className="block text-lg leading-tight">{c.name}</b>
                <span className="block truncate text-[13px] text-muted-foreground">pelotaya.com.ar/{c.slug}</span>
              </span>
              {c.id === current && <span className="text-xs font-bold text-primary">Último usado</span>}
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
