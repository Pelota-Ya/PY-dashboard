'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { DraftNotice } from '@/components/draft-notice';
import { Sheet } from '@/components/sheet';
import { Button, Chip, inputClass } from '@/components/ui-pasto';
import { useDraft } from '@/hooks/use-draft';
import { ApiError } from '@/lib/api-client';
import { fitDraft } from '@/lib/draft';
import { formatDayShort, formatTime } from '@/lib/format';
import { DAY_NAMES, nextDates, startTimes } from '@/lib/recurring';
import { toTime, WEEK } from '@/lib/schemas/court';
import { type RecurringForm, recurringSchema, type RecurringValues, toRecurringInput } from '@/lib/schemas/recurring';
import { recurringService } from '@/lib/services/panel.service';
import type { PanelCourt } from '@/lib/types/panel';
import { cn } from '@/lib/utils';
import { inputRule } from '@/lib/input-rules';

const errorText = 'text-[13px] text-destructive';

/** Alta de un turno fijo ("los del martes a las 21"). Si alguna fecha choca, la API no lo crea y dice con qué. */
export function RecurringSheet({
  clubId,
  courts,
  timezone,
  today,
  initial,
  onClose,
}: {
  clubId: string;
  courts: PanelCourt[];
  timezone: string;
  today: string;
  /** Desde un hueco de la Semana (cancha, día y hora) o un día de la Lista (día y desde cuándo). */
  initial?: { courtId?: string; dayOfWeek: number; time?: string; startsOn?: string };
  onClose: () => void;
}) {
  // Lo genera el formulario: si se corta la señal y reintenta, la API no lo crea dos veces.
  const [id] = useState(() => crypto.randomUUID());
  // Choque con otro turno: se muestra hasta que cambie algo del formulario.
  const [clash, setClash] = useState<string | null>(null);
  // En un celular chico el aviso aparecía debajo del borde y parecía que "Guardar" no hizo nada.
  const clashRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (clash) clashRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [clash]);
  const todayDow = new Date(`${today}T12:00:00Z`).getUTCDay();
  const initialCourt = courts.find((c) => c.id === initial?.courtId) ?? courts[0];
  const form = useForm<RecurringForm, unknown, RecurringValues>({
    mode: 'onTouched',
    resolver: zodResolver(recurringSchema),
    defaultValues: {
      courtId: initialCourt?.id ?? '',
      dayOfWeek: initial?.dayOfWeek ?? todayDow,
      time: initial?.time ?? '',
      durationMinutes: initialCourt?.slotMinutes ?? 60,
      customerName: '',
      customerPhone: '',
      label: '',
      price: '',
      startsOn: initial?.startsOn ?? today,
      endsOn: '',
    },
  });
  const { register, handleSubmit, setValue, setError, formState, control } = form;
  // Desde un hueco de la vista Semana manda el hueco; el resto viene del borrador.
  const draft = useDraft(`recurring:${clubId}`, form, (saved) => fitDraft(saved, { slot: initial, courts, today }));
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => setClash(null) }), [form]);

  const [courtId, dayOfWeek, time, duration, startsOn, endsOn] = useWatch({
    control,
    name: ['courtId', 'dayOfWeek', 'time', 'durationMinutes', 'startsOn', 'endsOn'],
  });
  const court = courts.find((c) => c.id === courtId);
  const day = Number(dayOfWeek);
  const times = court ? startTimes(court, day) : [];
  const durations = court ? [court.slotMinutes, court.slotMinutes * 2] : [60, 120];
  // Hoy a una hora que ya pasó no se agenda: la primera fecha es la semana que viene.
  const nowTime = formatTime(new Date().toISOString(), timezone);
  const preview = /^\d{4}-\d{2}-\d{2}$/.test(startsOn ?? '')
    ? nextDates(day, startsOn, typeof endsOn === 'string' && endsOn ? endsOn : undefined, 5)
        .filter((d) => !(d === today && time && time <= nowTime))
        .slice(0, 4)
    : [];

  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (v: RecurringValues) => recurringService.create(clubId, { id, ...toRecurringInput(v) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      toast.success('Turno fijo guardado');
      draft.clear();
      onClose();
    },
    onError: (e) => {
      if (!(e instanceof ApiError)) return;
      if (e.code === 'RECURRING_CLASH') setClash(e.message);
      else if (e.code === 'OUTSIDE_HOURS') setError('time', { message: e.message });
      else if (e.code === 'BAD_PHONE') setError('customerPhone', { message: e.message });
      else if (e.code === 'PAST_DATE' || e.code === 'NO_DATES') setError('startsOn', { message: e.message });
    },
  });
  const handled = ['RECURRING_CLASH', 'OUTSIDE_HOURS', 'BAD_PHONE', 'PAST_DATE', 'NO_DATES'];
  const apiError = save.error instanceof ApiError && handled.includes(save.error.code) ? null : save.error;

  const err = (name: keyof RecurringForm) =>
    formState.errors[name] ? (
      <span id={`rec-${name}-error`} className={errorText}>
        {String(formState.errors[name]?.message)}
      </span>
    ) : null;
  // El error está dentro del <label>: ya forma parte del nombre del campo, no se repite con aria-describedby.
  const invalid = (name: keyof RecurringForm) => ({ 'aria-invalid': !!formState.errors[name] });

  return (
    <Sheet title="Nuevo turno fijo" onClose={onClose}>
      <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="flex flex-col gap-4">
        {draft.restored && <DraftNotice onDiscard={draft.discard} />}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Cancha</span>
          <select
            {...register('courtId', {
              onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                setValue('time', '');
                setValue('durationMinutes', courts.find((c) => c.id === e.target.value)?.slotMinutes ?? 60);
              },
            })}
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
          <legend className="mb-1.5 text-sm font-semibold">Todos los</legend>
          <div className="grid grid-cols-7 gap-0.5">
            {WEEK.map(({ day: d, label }) => (
              <button
                key={d}
                type="button"
                aria-pressed={day === d}
                aria-label={DAY_NAMES[d]}
                onClick={() => {
                  setValue('dayOfWeek', d);
                  setValue('time', '');
                }}
                className={cn(
                  'h-11 rounded-xl border-[1.5px] text-sm font-semibold',
                  day === d ? 'border-foreground bg-foreground text-white' : 'text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">Hora</legend>
          {times.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {court ? `${court.name} no abre los ${DAY_NAMES[day].toLowerCase()}.` : 'Elegí una cancha.'}
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {times.map((m) => (
                <Chip
                  key={m}
                  active={time === toTime(m)}
                  className="justify-center px-2 tabular-nums"
                  onClick={() => setValue('time', toTime(m), { shouldValidate: true, shouldDirty: true })}
                >
                  {toTime(m)}
                </Chip>
              ))}
            </div>
          )}
          {err('time')}
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">Duración</legend>
          <div className="flex flex-wrap gap-2">
            {durations.map((d) => (
              <Chip key={d} active={Number(duration) === d} onClick={() => setValue('durationMinutes', d)}>
                {d} min
              </Chip>
            ))}
          </div>
          {err('durationMinutes')}
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Cliente</span>
          <input
            {...register('customerName')}
            {...inputRule('nombre', 60)}
            autoComplete="off"
            placeholder="Nombre"
            className={inputClass}
            {...invalid('customerName')}
          />
          {err('customerName')}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Celular</span>
          <input
            {...register('customerPhone')}
            {...inputRule('telefono', 20)}
            placeholder="11 2345-6789"
            className={inputClass}
            {...invalid('customerPhone')}
          />
          {err('customerPhone')}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Nombre del turno (opcional)</span>
          <input
            {...register('label')}
            autoComplete="off"
            maxLength={60}
            placeholder="Los del laburo"
            className={inputClass}
            {...invalid('label')}
          />
          {err('label')}
        </label>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-center justify-between gap-4">
            <span>
              <b className="block">Precio (opcional)</b>
              <span className="text-[13px] text-muted-foreground">Vacío: el de la franja de cada día</span>
            </span>
            <span className="relative w-40 shrink-0">
              <span aria-hidden className="absolute inset-y-0 left-3.5 grid place-items-center font-bold">
                $
              </span>
              <input
                {...register('price')}
                {...inputRule('precio', 15)}
                placeholder="Franja"
                className={cn(inputClass, 'pl-7 text-right font-bold')}
                {...invalid('price')}
              />
            </span>
          </label>
          {err('price')}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Desde</span>
            <input type="date" min={today} {...register('startsOn')} className={inputClass} {...invalid('startsOn')} />
            {err('startsOn')}
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Hasta (opcional)</span>
            <input
              type="date"
              min={startsOn || today}
              {...register('endsOn')}
              className={inputClass}
              {...invalid('endsOn')}
            />
            {err('endsOn')}
          </label>
        </div>

        {preview.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Próximas fechas:{' '}
            <span className="font-semibold text-foreground">{preview.map(formatDayShort).join(' · ')}</span>
          </p>
        )}

        {clash && (
          <p
            ref={clashRef}
            role="alert"
            className="scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
          >
            {clash} Elegí otro horario, otra cancha, o que empiece después de esa fecha.
          </p>
        )}
        {apiError && (
          <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive">
            {apiError.message}
          </p>
        )}

        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Guardando…' : 'Guardar turno fijo'}
        </Button>
      </form>
    </Sheet>
  );
}
