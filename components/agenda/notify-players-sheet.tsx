'use client';

import { Check, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Sheet } from '@/components/sheet';
import { Button, buttonVariants } from '@/components/ui-pasto';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import { groupByPhone, type EndedRecurring, type PlayerToNotify } from '@/lib/notify-players';
import { dayPlural, isEveryWeek, ofDays, repeatSummary } from '@/lib/recurring';
import { toTime } from '@/lib/schemas/court';
import { cancelNoticeMany, playerWhatsappUrl, recurringEndedNotice } from '@/lib/whatsapp';

/**
 * Después de cancelar varios turnos de una vez (borrar una cancha, "Bloquear varios"): un WhatsApp con el mensaje
 * escrito para cada jugador, con todos sus turnos juntos (un turno fijo que se termina va en una sola línea). La lista
 * no se puede volver a ver, así que cerrar con avisos pendientes pide confirmar. Si el nombre del club no cargó, el
 * mensaje dice "del club".
 */
export function NotifyPlayersSheet({
  players,
  ended: endedRecurring = [],
  clubName,
  clubSlug,
  timezone,
  onClose,
}: {
  players: PlayerToNotify[];
  /** Turnos fijos que se terminan (al borrar una cancha). */
  ended?: EndedRecurring[];
  clubName: string;
  clubSlug: string | undefined;
  timezone: string;
  onClose: () => void;
}) {
  const [notified, setNotified] = useState<Set<string>>(() => new Set());
  const groups = groupByPhone({ turns: players, ended: endedRecurring });
  const pending = groups.filter((g) => !notified.has(g.phone)).length;
  const close = () => {
    const left = pending === 1 ? 'Te queda 1 jugador sin avisar' : `Te quedan ${pending} jugadores sin avisar`;
    if (pending && !window.confirm(`${left} y la lista no se puede volver a ver. ¿Cerrar igual?`)) return;
    onClose();
  };
  const day = (iso: string) => formatDayShort(localDate(iso, timezone));
  return (
    <Sheet title="Avisá a los jugadores" onClose={close}>
      <p className="text-sm text-muted-foreground">
        Estos turnos se cancelaron. Si nadie les avisa, se presentan igual.
      </p>
      <ul className="mt-3 flex flex-col divide-y">
        {groups.map((g) => {
          const who = { customerName: g.name, clubName };
          const forNotice = (t: { startsAt: string; courtName: string }) => ({
            day: day(t.startsAt),
            time: formatTime(t.startsAt, timezone),
            courtName: t.courtName,
          });
          const turns = g.turns.map(forNotice);
          const kept = g.ended.flatMap((e) => e.kept).map(forNotice);
          const ended = g.ended.map((e) => ({
            days: ofDays(e.dayOfWeek, e.weeksOfMonth),
            time: toTime(e.startMinute),
            courtName: e.courtName,
            from: formatDayShort(e.from),
            continues: e.continues && { ...e.continues, from: formatDayShort(e.continues.from) },
          }));
          const href = playerWhatsappUrl(
            g.phone,
            g.ended.length ? recurringEndedNotice({ ...who, ended, turns, kept }) : cancelNoticeMany({ ...who, turns }),
            clubSlug,
          );
          const done = notified.has(g.phone);
          return (
            <li key={g.phone} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <b className="block truncate">{g.name}</b>
                {g.ended.map((e, i) => (
                  <span key={e.id} className="block text-[13px] text-muted-foreground tabular-nums">
                    Turno fijo ·{' '}
                    {isEveryWeek(e.weeksOfMonth) ? dayPlural(e.dayOfWeek) : repeatSummary(e.dayOfWeek, e.weeksOfMonth)}{' '}
                    {ended[i].time} · desde el {ended[i].from}
                  </span>
                ))}
                {g.turns.map((t) => (
                  <span key={t.id} className="block text-[13px] text-muted-foreground tabular-nums">
                    {day(t.startsAt)} · {formatTime(t.startsAt, timezone)} · {t.courtName}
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
