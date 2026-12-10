'use client';

import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { CourtSheet } from '@/components/club/court-sheet';
import { CourtsSkeleton } from '@/components/club/club-skeleton';
import { DeleteCourtSheet } from '@/components/club/delete-court-sheet';
import { Button, Card, SectionLabel } from '@/components/ui-pasto';
import type { ClubRole, PanelCourt } from '@/lib/types/panel';
import { formatPrice } from '@/lib/format';
import { describeDays, groupRules, SPORTS } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';

/** Canchas con sus horarios y precios. El dueño las edita y agrega; el encargado solo las ve. */
export function CourtsSection({ clubId, role }: { clubId: string; role: ClubRole | null }) {
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  // undefined = cerrado, null = cancha nueva.
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<PanelCourt | null>(null);
  const isOwner = role === 'owner';
  const list = courts.data ?? [];

  return (
    <>
      <SectionLabel>Canchas y precios</SectionLabel>
      {courts.isLoading && <CourtsSkeleton />}
      {courts.error && (
        <div role="alert" className="flex flex-col gap-2">
          <p>{courts.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void courts.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {courts.isSuccess && !list.length && (
        <p className="text-muted-foreground">
          {isOwner ? 'Todavía no cargaste canchas.' : 'El club todavía no tiene canchas cargadas.'}
        </p>
      )}
      <div className="flex flex-col gap-3">
        {list.map((c) => (
          <Card key={c.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-xl font-bold">{c.name}</h2>
                <p className="text-[13px] text-muted-foreground">
                  {SPORTS[c.sportCode] ?? c.sportCode} · turnos de {c.slotMinutes} min
                  {c.description && ` · ${c.description}`}
                </p>
                {!c.active && <p className="mt-1 text-[13px] font-semibold text-destructive">No se puede reservar</p>}
              </div>
              {isOwner && (
                <Button variant="ghost" size="md" className="shrink-0" onClick={() => setEditing(c.id)}>
                  <Pencil aria-hidden /> Editar
                  <span className="sr-only"> {c.name}</span>
                </Button>
              )}
            </div>
            <ul className="mt-2 flex flex-col divide-y text-sm">
              {groupRules(c.priceRules).map((b) => (
                <li key={`${b.days.join()}-${b.from}`} className="flex justify-between gap-3 py-1.5 tabular-nums">
                  <span>
                    {describeDays(b.days)} · {b.from}–{b.to}
                  </span>
                  <b>{formatPrice(Number(b.price))}</b>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {isOwner && courts.isSuccess && (
        <Button variant="ghost" className="mt-3" onClick={() => setEditing(null)}>
          <Plus aria-hidden /> Agregar cancha
        </Button>
      )}
      {!isOwner && courts.isSuccess && list.length > 0 && (
        <p className="mt-4 text-[13px] text-muted-foreground">
          Las canchas y los precios los cambia el dueño del club.
        </p>
      )}
      {editing !== undefined && (
        <CourtSheet
          clubId={clubId}
          court={list.find((c) => c.id === editing)}
          courts={list}
          onClose={() => setEditing(undefined)}
          onDelete={() => {
            setDeleting(list.find((c) => c.id === editing) ?? null);
            setEditing(undefined);
          }}
        />
      )}
      {deleting && <DeleteCourtSheet clubId={clubId} court={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
