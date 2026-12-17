'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { LoadError } from '@/components/agenda/load-error';
import { NotifyChange } from '@/components/recurring/notify-change';
import { Sheet } from '@/components/sheet';
import { Button, Chip, inputClass } from '@/components/ui-pasto';
import { formatDayShort, localDate, minutesInDay } from '@/lib/format';
import { instantAt } from '@/lib/move-times';
import { type MoveTarget, moveTimes } from '@/lib/recurring-move';
import { toTime } from '@/lib/schemas/court';
import { clubService, recurringService } from '@/lib/services/panel.service';
import { dateChangeNotice } from '@/lib/whatsapp';

/**
 * "Este lunes vienen a las 22": cambia la hora, la duración o la cancha de una sola fecha de un turno fijo. Las demás
 * no se tocan. Las horas ocupadas ese día se ven tachadas; la última palabra la tiene la API.
 */
export function MoveDateSheet({
  clubId,
  target: t,
  onClose,
}: {
  clubId: string;
  target: MoveTarget;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courtsQuery = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const agenda = useQuery({
    queryKey: ['agenda', clubId, t.date],
    queryFn: () => clubService.agenda(clubId, t.date),
  });
  // Sin la agenda del día, todas las horas parecerían libres: se espera o se avisa.
  const queries = [club, courtsQuery, agenda];
  const failed = queries.find((q) => q.isLoadingError)?.error;
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';
  const courts = (courtsQuery.data ?? []).filter((c) => c.active || c.id === t.courtId);

  const start = minutesInDay(t.startsAt, t.date, tz);
  const length = Math.round((Date.parse(t.endsAt) - Date.parse(t.startsAt)) / 60_000);
  const [courtId, setCourtId] = useState(t.courtId);
  const [minute, setMinute] = useState<number | null>(start);
  const [duration, setDuration] = useState(length);
  const court = courts.find((c) => c.id === courtId);

  const now = new Date().toISOString();
  const times = court
    ? moveTimes({
        court,
        target: t,
        duration,
        agenda: agenda.data,
        timezone: tz,
        // Hoy, una hora que ya pasó no se puede elegir.
        after: t.date === localDate(now, tz) ? minutesInDay(now, t.date, tz) : -1,
      })
    : [];
  const durations = [...new Set([court?.slotMinutes ?? length, (court?.slotMinutes ?? length) * 2, length])].sort(
    (a, b) => a - b,
  );
  // Al cambiar de cancha, la hora elegida puede no existir en la nueva: hay que elegir otra.
  const picked = times.some((x) => x.minute === minute) ? minute : null;
  const same = courtId === t.courtId && picked === start && duration === length;
  const chosenBusy = times.some((x) => x.minute === minute && x.busy);

  const busy = useRef(false);
  const save = useMutation({
    mutationFn: () =>
      recurringService.moveDate(clubId, t.recurringId, t.date, {
        courtId,
        startMinute: minute!,
        durationMinutes: duration,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
    },
  });

  const day = formatDayShort(t.date);
  const title = `Cambiar el ${day}`;
  // El día de verdad para el aviso: la 01:00 de la noche del jueves ya es viernes.
  const newDay = minute === null ? day : formatDayShort(localDate(instantAt(t.date, minute, tz).toISOString(), tz));

  if (save.isSuccess)
    return (
      <Sheet title={title} onClose={onClose}>
        <NotifyChange
          title={`Listo: ${newDay === day ? `el ${day} va` : `la del ${day} pasa al ${newDay}`} a las ${toTime(minute!)} en ${court?.name ?? 'la cancha'}`}
          customer={t.customer}
          message={dateChangeNotice({
            customerName: t.customer.name,
            clubName: club.data?.name ?? 'el club',
            day,
            newDay,
            time: toTime(minute!),
            courtName: court?.name ?? 'cancha',
          })}
          clubSlug={club.data?.slug}
          onDone={onClose}
        />
      </Sheet>
    );

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        {t.title} · solo cambia esta fecha; las demás siguen a su hora de siempre.
      </p>
      {failed ? (
        <LoadError message={failed.message} onRetry={() => queries.forEach((q) => void q.refetch())} />
      ) : queries.some((q) => q.isLoading) ? (
        <p role="status" className="mt-4 text-muted-foreground">
          Cargando…
        </p>
      ) : (
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            // Dos toques en el mismo instante, antes de que se deshabilite el botón: se manda uno.
            if (busy.current) return;
            busy.current = true;
            save.mutate(undefined, {
              onSettled: () => {
                busy.current = false;
              },
            });
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Cancha</span>
            <select
              value={courtId}
              onChange={(e) => {
                const next = courts.find((c) => c.id === e.target.value);
                // Otra cancha con turnos de otro largo: se ajusta la duración.
                if (next && next.slotMinutes !== court?.slotMinutes) {
                  setDuration(next.slotMinutes);
                }
                setCourtId(e.target.value);
                save.reset();
              }}
              className={inputClass}
            >
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Hora</legend>
            {times.length === 0 ? (
              <p className="text-sm text-muted-foreground">{court?.name} no tiene horarios para ese día.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {times.map((x) => (
                  <Chip
                    key={x.minute}
                    active={minute === x.minute}
                    disabled={x.busy}
                    aria-label={x.busy ? `${toTime(x.minute)}, ocupada` : undefined}
                    className="justify-center px-2 tabular-nums disabled:bg-muted disabled:text-muted-foreground disabled:line-through"
                    onClick={() => {
                      setMinute(x.minute);
                      save.reset();
                    }}
                  >
                    {toTime(x.minute)}
                  </Chip>
                ))}
              </div>
            )}
            {times.some((x) => x.busy) && (
              <p className="text-[13px] text-muted-foreground">Las horas tachadas están ocupadas ese día.</p>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Duración</legend>
            <div className="flex flex-wrap gap-2">
              {durations.map((d) => (
                <Chip
                  key={d}
                  active={duration === d}
                  onClick={() => {
                    setDuration(d);
                    save.reset();
                  }}
                >
                  {d} min
                </Chip>
              ))}
            </div>
          </fieldset>

          {chosenBusy && (
            <p role="alert" className="text-sm text-destructive">
              A las {toTime(minute!)} esa cancha está ocupada. Elegí otra hora, otra cancha o menos tiempo.
            </p>
          )}
          {save.error && (
            <p
              role="alert"
              className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
            >
              {save.error.message}
            </p>
          )}
          <Button type="submit" disabled={save.isPending || same || picked === null || chosenBusy}>
            {save.isPending
              ? 'Guardando…'
              : same
                ? 'Elegí otra hora o cancha'
                : picked === null
                  ? 'Elegí la hora'
                  : `Pasar a las ${toTime(picked)}`}
          </Button>
        </form>
      )}
    </Sheet>
  );
}
