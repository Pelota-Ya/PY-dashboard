'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MessageCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/sheet';
import { Button, buttonVariants } from '@/components/ui-pasto';
import { deletionLosses, toNotify } from '@/lib/court-deletion';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import { DAY_NAMES } from '@/lib/recurring';
import { toTime } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import type { CourtDeletion, PanelCourt } from '@/lib/types/panel';
import { cancelNotice, whatsappUrl } from '@/lib/whatsapp';

/**
 * Borrar una cancha de verdad (decisión del club, 2026-12-08): primero muestra todo lo que se pierde y a quién hay
 * que avisar; después de borrar, ofrece el WhatsApp para cada jugador con turno por jugar. No hay Deshacer.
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
  const [deleted, setDeleted] = useState<CourtDeletion | null>(null);
  // Un doble toque mandaba dos DELETE (el segundo da 404): `disabled` llega tarde, el ref no.
  const sent = useRef(false);
  const [notified, setNotified] = useState<Set<string>>(() => new Set());
  const remove = useMutation({
    mutationFn: () => clubService.deleteCourt(clubId, court.id),
    onError: () => {
      sent.current = false;
    },
    onSuccess: (d) => {
      for (const key of ['courts', 'agenda', 'recurring', 'recurring-requests', 'alerts'])
        void qc.invalidateQueries({ queryKey: [key, clubId] });
      toast.success(`Borraste ${d.courtName}`);
      if (toNotify(d).length) setDeleted(d);
      else onClose();
    },
  });
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';

  if (deleted) {
    // La cancha ya no existe: si se cierra esta hoja, la lista de teléfonos no se recupera.
    const pending = toNotify(deleted).filter((u) => !notified.has(u.id)).length;
    const close = () => {
      if (
        pending &&
        !window.confirm(`Te quedan ${pending} sin avisar y la lista no se puede volver a ver. ¿Cerrar igual?`)
      )
        return;
      onClose();
    };
    return (
      <Sheet title="Avisá a los jugadores" onClose={close}>
        <p className="text-sm text-muted-foreground">
          Estos turnos se cancelaron. Si nadie les avisa, se presentan igual.
        </p>
        <ul className="mt-3 flex flex-col divide-y">
          {toNotify(deleted).map((u) => {
            const href = whatsappUrl(
              u.customerPhone!,
              cancelNotice('cancelled', {
                customerName: u.customerName!,
                clubName: club.data?.name ?? '',
                day: formatDayShort(localDate(u.startsAt, tz)),
                time: formatTime(u.startsAt, tz),
                courtName: deleted.courtName,
              }),
            );
            return (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <b className="block truncate">{u.customerName}</b>
                  <span className="text-[13px] text-muted-foreground tabular-nums">
                    {formatDayShort(localDate(u.startsAt, tz))} · {formatTime(u.startsAt, tz)}
                  </span>
                </span>
                {href && club.data && (
                  <a
                    onClick={() => setNotified((s) => new Set(s).add(u.id))}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({
                      size: 'md',
                      variant: notified.has(u.id) ? 'ghost' : 'primary',
                      className: 'shrink-0',
                    })}
                  >
                    {notified.has(u.id) ? <Check aria-hidden /> : <MessageCircle aria-hidden />}
                    {notified.has(u.id) ? 'Avisado' : 'Avisar'}
                    <span className="sr-only"> a {u.customerName}</span>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        <Button variant="ghost" className="mt-4" onClick={close}>
          Listo
        </Button>
      </Sheet>
    );
  }

  const d = preview.data;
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
              <p className="mt-2">Después te dejamos avisarles por WhatsApp.</p>
            </div>
          )}
          {d.recurring.length > 0 && (
            <div className="text-sm">
              <p className="font-semibold">Turnos fijos que dejan de existir:</p>
              <ul className="mt-1 list-disc pl-5">
                {d.recurring.map((r) => (
                  <li key={r.id}>
                    {DAY_NAMES[r.dayOfWeek]} {toTime(r.startMinute)} · {r.label ?? r.customerName}
                  </li>
                ))}
              </ul>
            </div>
          )}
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
