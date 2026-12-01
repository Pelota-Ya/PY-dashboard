'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Ban } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Sheet } from '@/components/sheet';
import { Button, Chip } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { manualBookingSchema, toApiInput, type ManualBookingForm } from '@/lib/schemas/booking';
import { bookingsService } from '@/lib/services/panel.service';
import type { Agenda } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

export interface NewBookingPrefill {
  courtId?: string;
  date: string;
  time?: string;
  price?: number;
}

const field =
  'h-12 w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15';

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
  const { register, handleSubmit, watch, setValue, setError, formState } = form;
  const kind = watch('kind');
  const courtId = watch('courtId');
  const court = agenda.courts.find((c) => c.id === courtId);
  // Al cambiar de cancha (fútbol 60 → pádel 90), la duración pasa a la de esa cancha.
  useEffect(() => {
    if (court && court.id !== firstCourt?.id) setValue('durationMinutes', court.slotMinutes);
  }, [court, firstCourt?.id, setValue]);
  const durations = court ? [court.slotMinutes, court.slotMinutes * 2] : [60, 120];

  const save = useMutation({
    mutationFn: (v: z.output<typeof manualBookingSchema>) =>
      bookingsService.create(clubId, toApiInput(v, agenda.timezone)),
    onSuccess: (_, v) => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      toast.success(v.kind === 'block' ? 'Horario bloqueado' : 'Turno guardado');
      onClose();
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.code === 'SLOT_TAKEN')
        setError('time', { message: 'Ese horario se pisa con otro turno o bloqueo.' });
      else if (e instanceof ApiError && e.code === 'BAD_PHONE') setError('customerPhone', { message: e.message });
      else toast.error(e.message);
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
                autoComplete="off"
                placeholder="Nombre"
                aria-invalid={!!formState.errors.customerName}
                className={field}
              />
              {err('customerName')}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Celular</span>
              <input
                {...register('customerPhone')}
                inputMode="tel"
                placeholder="11 2345-6789"
                aria-invalid={!!formState.errors.customerPhone}
                className={field}
              />
              {err('customerPhone')}
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Motivo</span>
            <input {...register('blockReason')} placeholder="Lluvia, mantenimiento, torneo…" className={field} />
            {err('blockReason')}
          </label>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Cancha</span>
            <select {...register('courtId')} className={field}>
              {agenda.courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Hora</span>
            <input
              type="time"
              step={900}
              {...register('time')}
              aria-invalid={!!formState.errors.time}
              className={field}
            />
            {err('time')}
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Día</span>
          <input type="date" {...register('date')} className={field} />
        </label>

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
          <label className="flex items-center justify-between gap-4">
            <span>
              <b className="block">Precio</b>
              <span className="text-[13px] text-muted-foreground">Se precarga el de la franja</span>
            </span>
            <span className="relative w-40">
              <span className="absolute inset-y-0 left-3.5 grid place-items-center font-bold">$</span>
              <input {...register('price')} inputMode="numeric" className={cn(field, 'pl-7 text-right font-bold')} />
            </span>
          </label>
        )}

        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Guardando…' : kind === 'block' ? 'Bloquear' : 'Guardar turno'}
        </Button>
      </form>
    </Sheet>
  );
}
