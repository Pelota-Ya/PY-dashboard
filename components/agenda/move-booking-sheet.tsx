'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { LoadError } from '@/components/agenda/load-error';
import { NotifyChange } from '@/components/recurring/notify-change';
import { Sheet } from '@/components/sheet';
import { Button, Chip, inputClass } from '@/components/ui-pasto';
import { priceAfterMove } from '@/lib/booking-move';
import { formatDayShort, formatPrice, localDate, minutesInDay } from '@/lib/format';
import { rangePriceAt, slotPriceAt } from '@/lib/manual-slot';
import { freeTimes, instantAt, jornadaOf } from '@/lib/move-times';
import { toTime } from '@/lib/schemas/court';
import { bookingsService, clubService } from '@/lib/services/panel.service';
import type { PanelBooking } from '@/lib/types/panel';
import { bookingChangeNotice } from '@/lib/whatsapp';

/**
 * "Pasame al jueves a las 22": cambia el día, la hora, la duración o la cancha de un turno sin cancelarlo. Sigue
 * siendo la misma reserva (mismo código y mismo link del jugador). Las horas ocupadas ese día se ven tachadas; la
 * última palabra la tiene la API. Para una fecha de un turno fijo está `MoveDateSheet`.
 */
export function MoveBookingSheet({
  clubId,
  booking: b,
  timezone: tz,
  onClose,
}: {
  clubId: string;
  booking: PanelBooking & { customer: NonNullable<PanelBooking['customer']> };
  timezone: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const length = Math.round((Date.parse(b.endsAt) - Date.parse(b.startsAt)) / 60_000);
  // Día, hora y cancha elegidos. Sin tocar (null): los que tiene ahora.
  const [chosenDate, setDate] = useState<string | null>(null);
  const [courtId, setCourtId] = useState(b.courtId);
  const [chosenMinute, setMinute] = useState<number | null>(null);
  const [duration, setDuration] = useState(length);
  // El precio de antes: al guardar, la agenda se refresca y `b` ya llega con el nuevo.
  const [oldPrice] = useState(b.price);

  const now = new Date().toISOString();
  const today = localDate(now, tz);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courtsQuery = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const courts = (courtsQuery.data ?? []).filter((c) => c.active || c.id === b.courtId);
  const court = courts.find((c) => c.id === courtId);
  const own = courtsQuery.data?.find((c) => c.id === b.courtId);
  // Su día es la jornada, como en la agenda: el turno de las 00:30 de una franja nocturna es del día anterior.
  const fromDate = own ? jornadaOf(own, b.startsAt, tz) : localDate(b.startsAt, tz);
  const from = { date: fromDate, startsAt: b.startsAt, courtId: b.courtId, bookingId: b.id };
  const start = minutesInDay(b.startsAt, fromDate, tz);
  const date = chosenDate ?? fromDate;
  const minute = chosenMinute ?? start;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today;
  const agenda = useQuery({
    queryKey: ['agenda', clubId, date],
    queryFn: () => clubService.agenda(clubId, date),
    enabled: validDate && !!own,
  });
  // La del día que tiene ahora, para saber si su precio es el de la franja (y entonces cambia) o uno cargado a mano.
  const fromAgenda = useQuery({
    queryKey: ['agenda', clubId, fromDate],
    queryFn: () => clubService.agenda(clubId, fromDate),
    enabled: !!own && b.source !== 'web' && b.price !== null,
  });
  // Sin la agenda del día, todas las horas parecerían libres: se espera o se avisa.
  const queries = [club, courtsQuery, agenda];
  const failed = queries.find((q) => q.isLoadingError)?.error;

  const times =
    court && validDate
      ? freeTimes({
          court,
          from,
          date,
          duration,
          agenda: agenda.data,
          timezone: tz,
          // Hoy, una hora que ya pasó no se puede elegir.
          after: date === today ? minutesInDay(now, date, tz) : -1,
          overnight: true,
        })
      : [];
  const durations = [...new Set([court?.slotMinutes ?? length, (court?.slotMinutes ?? length) * 2, length])].sort(
    (x, y) => x - y,
  );
  // Al cambiar de día o de cancha, la hora elegida puede no existir: hay que elegir otra.
  const picked = times.some((x) => x.minute === minute) ? minute : null;
  const same = date === fromDate && courtId === b.courtId && picked === start && duration === length;
  const chosenBusy = times.some((x) => x.minute === minute && x.busy);
  const startsAt = instantAt(date, minute, tz);
  const endsAt = new Date(startsAt.getTime() + duration * 60_000);
  const old = fromAgenda.data;
  const price =
    !same && picked !== null && !chosenBusy && agenda.data
      ? priceAfterMove(b, {
          oldRange: old && rangePriceAt(old, b.courtId, new Date(b.startsAt), new Date(b.endsAt)),
          oldSlot: old && slotPriceAt(old, b.courtId, new Date(b.startsAt)),
          next: rangePriceAt(agenda.data, courtId, startsAt, endsAt),
        })
      : null;

  const busy = useRef(false);
  const save = useMutation({
    mutationFn: () =>
      bookingsService.move(clubId, b.id, { courtId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['alerts', clubId] });
    },
    // Si se ocupó mientras elegía, que se vea tachada.
    onError: () => void agenda.refetch(),
  });
  const reset = () => save.reset();

  const title = `Cambiar turno de ${b.customer.name.trim().split(/\s+/)[0]}`;
  // El día de verdad (la madrugada de una franja nocturna ya es el día siguiente).
  const day = formatDayShort(validDate ? localDate(instantAt(date, minute, tz).toISOString(), tz) : date);
  const newPrice = save.data?.price;

  if (save.isSuccess)
    return (
      <Sheet title={title} onClose={onClose}>
        <NotifyChange
          title={`Listo: pasó al ${day} a las ${toTime(minute)} en ${court?.name ?? 'la cancha'}${
            newPrice != null && newPrice !== oldPrice ? `. Ahora sale ${formatPrice(newPrice)}` : ''
          }`}
          customer={b.customer}
          message={bookingChangeNotice({
            customerName: b.customer.name,
            clubName: club.data?.name ?? '',
            day,
            time: toTime(minute),
            courtName: court?.name ?? 'la cancha',
          })}
          clubSlug={club.data?.slug}
          onDone={onClose}
        />
      </Sheet>
    );

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="text-sm text-muted-foreground">Sigue siendo el mismo turno: no se cancela ni cambia su código.</p>
      {failed ? (
        <LoadError message={failed.message} onRetry={() => queries.forEach((q) => void q.refetch())} />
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
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Día</span>
              <input
                type="date"
                min={today}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  reset();
                }}
                aria-invalid={!validDate}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Cancha</span>
              <select
                value={courtId}
                onChange={(e) => {
                  const next = courts.find((c) => c.id === e.target.value);
                  // Otra cancha con turnos de otro largo: se ajusta la duración.
                  if (next && next.slotMinutes !== court?.slotMinutes) setDuration(next.slotMinutes);
                  setCourtId(e.target.value);
                  reset();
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
          </div>

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Hora</legend>
            {!validDate ? (
              <p role="alert" className="text-sm text-destructive">
                Elegí un día de hoy en adelante.
              </p>
            ) : queries.some((q) => q.isPending) ? (
              <p role="status" className="text-sm text-muted-foreground">
                Buscando horarios libres…
              </p>
            ) : times.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {court?.name ?? 'Esa cancha'} no tiene horarios libres para ese día.
              </p>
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
                      reset();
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
                    reset();
                  }}
                >
                  {d} min
                </Chip>
              ))}
            </div>
          </fieldset>

          {chosenBusy && (
            <p role="alert" className="text-sm text-destructive">
              A las {toTime(minute)} esa cancha está ocupada. Elegí otra hora, otra cancha o menos tiempo.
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
          {price && (
            <p role="status" className="text-sm">
              {price.kept
                ? `Mantiene el precio que cargaron: ${formatPrice(price.price)}.`
                : price.price === b.price
                  ? `Sigue saliendo ${formatPrice(price.price)}.`
                  : `Va a salir ${formatPrice(price.price)}${b.price !== null ? ` (antes ${formatPrice(b.price)})` : ''}.`}
            </p>
          )}
          <Button type="submit" disabled={save.isPending || agenda.isPending || same || picked === null || chosenBusy}>
            {save.isPending
              ? 'Guardando…'
              : same
                ? 'Elegí otro día, hora o cancha'
                : !validDate
                  ? 'Elegí el día'
                  : picked === null
                    ? 'Elegí la hora'
                    : `Pasar al ${day} a las ${toTime(picked)}`}
          </Button>
        </form>
      )}
    </Sheet>
  );
}
