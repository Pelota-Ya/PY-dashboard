'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/sheet';
import { NotifyPlayersSheet } from '@/components/agenda/notify-players-sheet';
import { Button } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { deletionLosses, FEE_DROP_NOTE, toNotify } from '@/lib/court-deletion';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { PlayersToNotify } from '@/lib/notify-players';
import { repeatSummary } from '@/lib/recurring';
import { toTime } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import type { PanelCourt } from '@/lib/types/panel';

/**
 * Borrar una cancha de verdad (decisión del club, 2026-12-08): primero muestra todo lo que se pierde y a quién hay
 * que avisar; después de borrar, ofrece el WhatsApp para cada jugador con turno por jugar o turno fijo. No hay Deshacer.
 */
export function DeleteCourtSheet({
  clubId,
  court,
  onClose,
}: {
  clubId: string;
  court: PanelCourt;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  // Sin caché: lo que se muestra tiene que ser lo de ahora (pudo entrar un turno hace un minuto).
  const preview = useQuery({
    queryKey: ['court-deletion', clubId, court.id],
    queryFn: () => clubService.courtDeletion(clubId, court.id),
    gcTime: 0,
  });
  const [deleted, setDeleted] = useState<PlayersToNotify | null>(null);
  // Un doble toque mandaba dos DELETE (el segundo da 404): `disabled` llega tarde, el ref no.
  const sent = useRef(false);
  const remove = useMutation({
    mutationFn: () =>
      clubService.deleteCourt(clubId, court.id).catch((e: unknown) => {
        // La cancha ya no está: se borró en un intento cuya respuesta no llegó. Los avisos salen del resumen que se mostró.
        if (e instanceof ApiError && e.status === 404 && preview.data) return preview.data;
        throw e;
      }),
    onError: () => {
      sent.current = false;
    },
    onSuccess: (d) => {
      for (const key of ['courts', 'agenda', 'recurring', 'recurring-requests', 'alerts', 'notifications'])
        void qc.invalidateQueries({ queryKey: [key, clubId] });
      toast.success(`Borraste ${d.courtName}`);
      const toTell = toNotify(d, tz);
      if (toTell.turns.length || toTell.ended.length) setDeleted(toTell);
      else onClose();
    },
  });
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';

  if (deleted) {
    return (
      <NotifyPlayersSheet
        players={deleted.turns}
        ended={deleted.ended}
        clubName={club.data?.name ?? ''}
        clubSlug={club.data?.slug}
        timezone={tz}
        onClose={onClose}
      />
    );
  }

  const d = preview.data;
  const notices = d ? toNotify(d, tz) : { turns: [], ended: [] };
  return (
    <Sheet title={`¿Borrar ${court.name}?`} onClose={onClose}>
      {preview.isLoading && <p className="text-muted-foreground">Revisando qué tiene la cancha…</p>}
      {preview.error && (
        <div role="alert" className="flex flex-col gap-2">
          <p>{preview.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void preview.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {d && (
        <div className="flex flex-col gap-4">
          <p>Se borra para siempre y no se puede deshacer.</p>
          <div>
            <p className="text-sm font-semibold">Se borra también:</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {deletionLosses(d).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
          {d.upcoming.length > 0 && (
            <div className="rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3 text-sm">
              <p className="font-semibold">
                {d.upcoming.length === 1
                  ? 'Se cancela 1 turno por jugar'
                  : `Se cancelan ${d.upcoming.length} turnos por jugar`}
                :
              </p>
              <ul className="mt-1 flex flex-col gap-0.5 tabular-nums">
                {d.upcoming.map((u) => (
                  <li key={u.id}>
                    {formatDayShort(localDate(u.startsAt, tz))} · {formatTime(u.startsAt, tz)} ·{' '}
                    {u.customerName ?? 'Sin nombre'}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {d.recurring.length > 0 && (
            <div className="text-sm">
              <p className="font-semibold">Turnos fijos que se terminan en esta cancha:</p>
              <ul className="mt-1 list-disc pl-5">
                {d.recurring.map((r) => (
                  <li key={r.id}>
                    {repeatSummary(r.dayOfWeek, r.weeksOfMonth)} {toTime(r.startMinute)} · {r.label ?? r.customerName}
                    {r.continues && ` (sigue en ${r.continues.courtName} desde el ${formatDayShort(r.continues.from)})`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(notices.turns.length > 0 || notices.ended.length > 0) && (
            <p className="text-sm">Después te dejamos avisarles a los jugadores por WhatsApp.</p>
          )}
          {court.active && <p className="text-sm">{FEE_DROP_NOTE}</p>}
          {remove.error && (
            <p
              role="alert"
              className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
            >
              {remove.error.message}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={() => {
                if (sent.current) return;
                sent.current = true;
                remove.mutate();
              }}
            >
              {remove.isPending ? 'Borrando…' : `Borrar ${court.name}`}
            </Button>
            <Button variant="ghost" disabled={remove.isPending} onClick={onClose}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
