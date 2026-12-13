'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Ban } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { SlotTimePicker, SlotTimePickerSkeleton } from '@/components/agenda/slot-time-picker';
import { DraftNotice } from '@/components/draft-notice';
import { Sheet } from '@/components/sheet';
import { Button, Chip, inputClass } from '@/components/ui-pasto';
import { useDraft } from '@/hooks/use-draft';
import { ApiError } from '@/lib/api-client';
import { fitDraft } from '@/lib/draft';
import { localDate } from '@/lib/format';
import { findOverlap, overlapMessage, slotPriceAt, withinOpenHours } from '@/lib/manual-slot';
import { localInstant, manualBookingSchema, toApiInput, type ManualBookingForm } from '@/lib/schemas/booking';
import { bookingsService, clubService } from '@/lib/services/panel.service';
import type { Agenda } from '@/lib/types/panel';
import { cn } from '@/lib/utils';
import { inputRule } from '@/lib/input-rules';

export interface NewBookingPrefill {
  courtId?: string;
  date: string;
  time?: string;
  price?: number;
}

/** Pensado para cargar el turno mientras el encargado habla por teléfono: todo precargado si viene de tocar un hueco. */
export function NewBookingSheet({
  clubId,
  agenda,
  prefill,
  onClose,
}: {
  clubId: string;
  agenda: Agenda;
  prefill: NewBookingPrefill;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const firstCourt = agenda.courts.find((c) => c.id === prefill.courtId) ?? agenda.courts[0];
  const form = useForm<ManualBookingForm, unknown, z.output<typeof manualBookingSchema>>({
    mode: 'onTouched',
    resolver: zodResolver(manualBookingSchema),
    defaultValues: {
      kind: 'booking',
      courtId: firstCourt?.id ?? '',
      date: prefill.date,
      time: prefill.time ?? '',
      durationMinutes: firstCourt?.slotMinutes ?? 60,
      price: prefill.price,
    },
  });
  const { register, handleSubmit, watch, setValue, setError, getFieldState, formState } = form;
  // Si se abrió tocando un hueco, manda el hueco; el resto (cliente, tipo, precio) viene del borrador.
  const draft = useDraft(`booking:${clubId}`, form, (saved) =>
    fitDraft(saved, {
      slot: prefill.time
        ? { courtId: firstCourt?.id ?? '', date: prefill.date, time: prefill.time, price: prefill.price }
        : undefined,
      courts: agenda.courts,
    }),
  );
  const kind = watch('kind');
  const courtId = watch('courtId');
  const date = watch('date');
  const time = watch('time');
  const duration = Number(watch('durationMinutes'));
  const tz = agenda.timezone;
  const today = localDate(new Date().toISOString(), tz);

  // La agenda del día ELEGIDO (no la del día que se estaba mirando): horarios y ocupación reales de ese día.
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date ?? '');
  const otherDay = useQuery({
    queryKey: ['agenda', clubId, date],
    queryFn: () => clubService.agenda(clubId, date),
    enabled: validDate && date !== agenda.date,
  });
  const day = date === agenda.date ? agenda : otherDay.data;
  const court = (day ?? agenda).courts.find((c) => c.id === courtId) ?? agenda.courts.find((c) => c.id === courtId);

  // Aviso ANTES de guardar: se pisa con otro turno/bloqueo, o la cancha está cerrada. La API igual lo garantiza.
  const start = localInstant(date ?? '', time ?? '', tz);
  const end = start && duration > 0 ? new Date(start.getTime() + duration * 60_000) : null;
  const overlap = day && start && end ? findOverlap(day, courtId, start, end) : null;
  const closed = kind === 'booking' && day && start && end ? !withinOpenHours(day, courtId, start, end) : false;
  const past = validDate && date < today;
  const blocker = past
    ? 'Ese día ya pasó.'
    : overlap
      ? overlapMessage(overlap, tz)
      : closed
        ? 'La cancha está cerrada en parte de ese horario. Revisá la hora o la duración.'
        : null;
  // Al cambiar de cancha (fútbol 60 → pádel 90), la duración pasa a la de esa cancha.
  useEffect(() => {
    if (court && court.id !== firstCourt?.id) setValue('durationMinutes', court.slotMinutes);
  }, [court, firstCourt?.id, setValue]);
  const durations = court ? [court.slotMinutes, court.slotMinutes * 2] : [60, 120];

  // Precio de la franja cada vez que cambian día, cancha u hora, salvo que el encargado ya lo haya escrito a mano
  // (descuento, amigo del club). Vacío si la cancha no abre a esa hora: así la API usa el suyo, nunca $0.
  const startMs = start?.getTime() ?? null;
  useEffect(() => {
    if (!day || startMs === null || getFieldState('price').isDirty) return;
    setValue('price', slotPriceAt(day, courtId, new Date(startMs)) ?? undefined);
  }, [day, courtId, startMs, getFieldState, setValue]);

  const save = useMutation({
    mutationFn: (v: z.output<typeof manualBookingSchema>) =>
      bookingsService.create(clubId, toApiInput(v, agenda.timezone)),
    onSuccess: (_, v) => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      toast.success(v.kind === 'block' ? 'Horario bloqueado' : 'Turno guardado');
      draft.clear();
      onClose();
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN')
        setError('time', { message: 'Ese horario se pisa con otro turno o bloqueo.' });
      else if (e instanceof ApiError && e.code === 'OUTSIDE_HOURS') setError('time', { message: e.message });
      else if (e instanceof ApiError && e.code === 'PAST_DATE') setError('date', { message: e.message });
      else if (e instanceof ApiError && e.code === 'BAD_PHONE') setError('customerPhone', { message: e.message });
      else if (e instanceof ApiError && e.code === 'NOT_FOUND') {
        // La borraron mientras se cargaba el turno: la agenda nueva ya no la trae.
        setValue('courtId', agenda.courts.find((c) => c.id !== courtId)?.id ?? '');
        setValue('time', '');
        setError('courtId', { message: 'La cancha que habías elegido ya no existe. Revisá la cancha y la hora.' });
        void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      } else toast.error(e.message);
    },
  });

  const err = (name: keyof ManualBookingForm) =>
    formState.errors[name] ? (
      <span id={`${name}-error`} className="text-[13px] text-destructive">
        {String(formState.errors[name]?.message)}
      </span>
    ) : null;

  return (
    <Sheet title={kind === 'block' ? 'Bloquear horario' : 'Nuevo turno'} onClose={onClose}>
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-4" noValidate>
        {draft.restored && <DraftNotice onDiscard={draft.discard} />}
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
          {(['booking', 'block'] as const).map((k) => (
            <Chip key={k} active={kind === k} className="justify-center" onClick={() => setValue('kind', k)}>
              {k === 'block' && <Ban className="size-4" aria-hidden />}
              {k === 'booking' ? 'Turno' : 'Bloqueo'}
            </Chip>
          ))}
        </div>

        {kind === 'booking' ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Cliente</span>
              <input
                {...register('customerName')}
                {...inputRule('nombre', 60)}
                autoComplete="off"
                placeholder="Nombre"
                aria-invalid={!!formState.errors.customerName}
                aria-describedby={formState.errors.customerName ? 'customerName-error' : undefined}
                className={inputClass}
              />
              {err('customerName')}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Celular</span>
              <input
                {...register('customerPhone')}
                {...inputRule('telefono', 20)}
                placeholder="11 2345-6789"
                aria-invalid={!!formState.errors.customerPhone}
                aria-describedby={formState.errors.customerPhone ? 'customerPhone-error' : undefined}
                className={inputClass}
              />
              {err('customerPhone')}
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Motivo</span>
            <input
              {...register('blockReason')}
              maxLength={80}
              placeholder="Lluvia, mantenimiento, torneo…"
              aria-invalid={!!formState.errors.blockReason}
              aria-describedby={formState.errors.blockReason ? 'blockReason-error' : undefined}
              className={inputClass}
            />
            {err('blockReason')}
          </label>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Día</span>
            <input
              type="date"
              min={today}
              {...register('date', { onChange: () => setValue('time', '') })}
              aria-invalid={!!formState.errors.date || past}
              className={inputClass}
            />
            {err('date')}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Cancha</span>
            <select {...register('courtId', { onChange: () => setValue('time', '') })} className={inputClass}>
              {agenda.courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {err('courtId')}
          </label>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Hora</span>
          {/* Mientras reintenta va el skeleton: con el error viejo en pantalla parece que el botón no hizo nada. */}
          {otherDay.error && !otherDay.isFetching ? (
            <p role="alert" className="text-sm text-destructive">
              {otherDay.error.message}{' '}
              <button
                type="button"
                className="inline-flex min-h-11 items-center px-1 font-bold underline"
                onClick={() => otherDay.refetch()}
              >
                Reintentar
              </button>
            </p>
          ) : validDate && !day ? (
            <SlotTimePickerSkeleton />
          ) : (
            <SlotTimePicker
              key={`${date}-${courtId}`}
              slots={day?.courts.find((c) => c.id === courtId)?.slots ?? []}
              timezone={tz}
              value={time ?? ''}
              onChange={(v) => setValue('time', v, { shouldValidate: true })}
              invalid={!!formState.errors.time}
            />
          )}
          {err('time')}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Duración</span>
          <div className="flex flex-wrap gap-2">
            {durations.map((d) => (
              <Chip
                key={d}
                active={Number(watch('durationMinutes')) === d}
                onClick={() => setValue('durationMinutes', d)}
              >
                {d} min
              </Chip>
            ))}
          </div>
          {err('durationMinutes')}
        </div>

        {kind === 'booking' && (
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center justify-between gap-4">
              <span>
                <b className="block">Precio</b>
                <span className="text-[13px] text-muted-foreground">Se precarga el de la franja</span>
              </span>
              <span className="relative w-40">
                <span aria-hidden className="absolute inset-y-0 left-3.5 grid place-items-center font-bold">
                  $
                </span>
                <input
                  {...register('price')}
                  {...inputRule('precio', 15)}
                  aria-invalid={!!formState.errors.price}
                  aria-describedby={formState.errors.price ? 'price-error' : undefined}
                  className={cn(inputClass, 'pl-7 text-right font-bold')}
                />
              </span>
            </label>
            {err('price')}
          </div>
        )}

        {blocker && (
          <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive">
            {blocker}
          </p>
        )}

        <Button type="submit" disabled={save.isPending || !!blocker}>
          {save.isPending ? 'Guardando…' : kind === 'block' ? 'Bloquear' : 'Guardar turno'}
        </Button>
      </form>
    </Sheet>
  );
}
