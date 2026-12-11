'use client';

import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CustomerSheet } from '@/components/customers/customer-sheet';
import { ClubSwitch } from '@/components/layout/club-switch';
import { Button, Card, inputClass, SkeletonLine } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { customerStats } from '@/lib/customers';
import { formatPhone } from '@/lib/format';
import { clubService, CUSTOMERS_PAGE, customersService } from '@/lib/services/panel.service';
import type { CustomerSummary } from '@/lib/types/panel';

/** Lo que tarda en buscar después de la última tecla: no se pide a la API por cada letra. */
const SEARCH_DELAY_MS = 250;

/** Jugadores del club: buscador por nombre o celular y la ficha de cada uno. Pensado para usar mientras atiende. */
export function CustomersView({ clubId }: { clubId: string }) {
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const me = useClubRole(clubId);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  const list = useInfiniteQuery({
    queryKey: ['customers', clubId, q],
    queryFn: ({ pageParam }) => customersService.list(clubId, q, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < last.total ? loaded : undefined;
    },
    // Mientras busca lo nuevo, queda la lista anterior (no parpadea a "cargando" por cada letra).
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<CustomerSummary | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;
  const searching = !!q;

  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-16">
      <ClubSwitch name={club.error ? '' : club.data?.name} className="text-[13px] text-muted-foreground md:hidden" />
      <h1 className="text-[28px] font-bold">Clientes</h1>

      <form role="search" className="relative mt-3" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="customer-search" className="sr-only">
          Buscar por nombre o celular
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          id="customer-search"
          ref={input}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={80}
          autoComplete="off"
          placeholder="Nombre o celular"
          className={`${inputClass} pr-12 pl-11 [&::-webkit-search-cancel-button]:hidden`}
        />
        {text && (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              setText('');
              input.current?.focus();
            }}
            className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground"
          >
            <X className="size-5" aria-hidden />
          </button>
        )}
      </form>

      <p aria-live="polite" className="mt-2 min-h-5 text-[13px] text-muted-foreground">
        {list.isSuccess &&
          (searching
            ? total === 1
              ? '1 cliente encontrado'
              : `${total} clientes encontrados`
            : total === 1
              ? '1 cliente'
              : `${total} clientes`)}
      </p>

      {list.isLoading && (
        <Card className="mt-1 divide-y" aria-busy="true">
          <span className="sr-only">Cargando…</span>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col gap-2 p-4">
              <SkeletonLine className="h-5" barClassName="w-2/5" />
              <SkeletonLine className="h-4" barClassName="w-3/5" />
            </div>
          ))}
        </Card>
      )}
      {list.error && !list.data && (
        <div role="alert" className="mt-4 flex flex-col gap-2">
          <p>{list.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void list.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {list.isSuccess && !items.length && (
        <p className="mt-4 text-muted-foreground">
          {searching
            ? 'No encontramos a nadie con ese nombre o celular. Probá con una parte del nombre o los últimos números.'
            : 'Todavía no hay clientes. Aparecen solos cuando alguien reserva o le cargás un turno.'}
        </p>
      )}
      {items.length > 0 && (
        <Card className={`mt-1 divide-y transition-opacity ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
          {items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpen(c)}
              className="flex w-full items-center gap-3 p-4 text-left transition-colors duration-150 active:bg-muted md:hover:bg-muted"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <b className="break-words">{c.name}</b>
                  {c.tier === 'blocked' && (
                    <span className="text-[13px] font-semibold text-destructive">Bloqueado para la web</span>
                  )}
                  {c.tier === 'trusted' && <span className="text-[13px] font-semibold text-primary">De confianza</span>}
                </span>
                <span className="block text-[13px] text-muted-foreground tabular-nums">
                  {formatPhone(c.phone)} · {customerStats(c)}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ))}
        </Card>
      )}
      {list.hasNextPage && (
        <Button
          variant="ghost"
          className="mt-3"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Cargando…' : `Ver ${Math.min(CUSTOMERS_PAGE, total - items.length)} más`}
        </Button>
      )}

      {open && (
        <CustomerSheet
          clubId={clubId}
          customer={open}
          role={me.role}
          timezone={club.data?.timezone ?? 'America/Argentina/Buenos_Aires'}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}
