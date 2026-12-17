'use client';

import { useQuery } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { useState } from 'react';
import { BlockRangeSheet } from '@/components/agenda/block-range-sheet';
import { LoadError } from '@/components/agenda/load-error';
import { Sheet } from '@/components/sheet';
import { Chip, Skeleton } from '@/components/ui-pasto';
import { localDate } from '@/lib/format';
import { clubService } from '@/lib/services/panel.service';

/** "Bloquear varios" en un toque desde el encabezado de la Agenda: un día de lluvia se busca apurado. */
export function BlockRangeButton({ clubId, date }: { clubId: string; date: string }) {
  const [open, setOpen] = useState(false);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  // Todas las del club y no las de la agenda: la que hoy está cerrada también se bloquea si el rango sigue.
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const failed = [club, courts].find((q) => q.isLoadingError && !q.isFetching);
  const close = () => setOpen(false);

  return (
    <>
      <Chip
        aria-label="Bloquear varios días o canchas"
        className="ml-auto rounded-xl px-2.5 sm:px-4"
        onClick={() => setOpen(true)}
      >
        <Ban className="size-4 max-[359px]:hidden" aria-hidden /> Bloquear
      </Chip>
      {open &&
        (club.data && courts.data ? (
          <BlockRangeSheet
            clubId={clubId}
            clubName={club.data.name}
            clubSlug={club.data.slug}
            courts={courts.data.filter((c) => c.active)}
            timezone={club.data.timezone}
            today={localDate(new Date().toISOString(), club.data.timezone)}
            date={date}
            onClose={close}
          />
        ) : (
          <Sheet title="Bloquear varios" onClose={close}>
            {failed?.error ? (
              <LoadError message={failed.error.message} onRetry={() => void failed.refetch()} />
            ) : (
              <>
                <p role="status" className="sr-only">
                  Cargando las canchas…
                </p>
                <Skeleton className="h-64 rounded-[var(--radius)]" />
              </>
            )}
          </Sheet>
        ))}
    </>
  );
}
