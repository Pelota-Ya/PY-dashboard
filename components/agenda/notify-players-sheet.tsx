'use client';

import { Check, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '@/components/sheet';
import { Button, buttonVariants } from '@/components/ui-pasto';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import { groupByPhone, type PlayerToNotify } from '@/lib/notify-players';
import { cancelNoticeMany, whatsappUrl } from '@/lib/whatsapp';

/**
 * Después de cancelar varios turnos de una vez (borrar una cancha, "Bloquear varios"): un WhatsApp con el mensaje
 * escrito para cada jugador, con todos sus turnos juntos. La lista no se puede volver a ver, así que cerrar con
 * avisos pendientes pide confirmar. Si el nombre del club no cargó, el mensaje dice "del club".
 */
export function NotifyPlayersSheet({
  players,
  clubName,
  timezone,
  onClose,
}: {
  players: PlayerToNotify[];
  clubName: string;
  timezone: string;
  onClose: () => void;
}) {
  const [notified, setNotified] = useState<Set<string>>(() => new Set());
  const groups = groupByPhone(players);
  const pending = groups.filter((g) => !notified.has(g.phone)).length;
  const close = () => {
    const left = pending === 1 ? 'Te queda 1 jugador sin avisar' : `Te quedan ${pending} jugadores sin avisar`;
    if (pending && !window.confirm(`${left} y la lista no se puede volver a ver. ¿Cerrar igual?`)) return;
    onClose();
  };
  const when = (iso: string) => `${formatDayShort(localDate(iso, timezone))} · ${formatTime(iso, timezone)}`;
  return (
    <Sheet title="Avisá a los jugadores" onClose={close}>
      <p className="text-sm text-muted-foreground">
        Estos turnos se cancelaron. Si nadie les avisa, se presentan igual.
      </p>
      <ul className="mt-3 flex flex-col divide-y">
        {groups.map((g) => {
          const href = whatsappUrl(
            g.phone,
            cancelNoticeMany({
              customerName: g.name,
              clubName,
              turns: g.turns.map((t) => ({
                day: formatDayShort(localDate(t.startsAt, timezone)),
                time: formatTime(t.startsAt, timezone),
                courtName: t.courtName,
              })),
            }),
          );
          const done = notified.has(g.phone);
          return (
            <li key={g.phone} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <b className="block truncate">{g.name}</b>
                {g.turns.map((t) => (
                  <span key={t.id} className="block text-[13px] text-muted-foreground tabular-nums">
                    {when(t.startsAt)} · {t.courtName}
                  </span>
                ))}
              </span>
              {href && (
                <a
                  onClick={() => setNotified((s) => new Set(s).add(g.phone))}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ size: 'md', variant: done ? 'ghost' : 'primary', className: 'shrink-0' })}
                >
                  {done ? <Check aria-hidden /> : <MessageCircle aria-hidden />}
                  {done ? 'Avisado' : 'Avisar'}
                  <span className="sr-only"> a {g.name}</span>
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
