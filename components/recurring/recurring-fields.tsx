'use client';

import { useEffect, useRef } from 'react';
import { type UseFormReturn, useWatch } from 'react-hook-form';
import { WeeksOfMonthField } from '@/components/recurring/weeks-of-month-field';
import { Chip, inputClass } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { formatDayShort, formatTime } from '@/lib/format';
import { inputRule } from '@/lib/input-rules';
import { DAY_NAMES, nextDates, startTimes } from '@/lib/recurring';
import { toTime, WEEK } from '@/lib/schemas/court';
import type { RecurringForm, RecurringValues } from '@/lib/schemas/recurring';
import type { PanelCourt } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

type Form = UseFormReturn<RecurringForm, unknown, RecurringValues>;

const errorText = 'text-[13px] text-destructive';

/** Errores de la API que se muestran en su campo o en el aviso de choque; el resto va en un aviso general. */
const HANDLED = ['RECURRING_CLASH', 'OUTSIDE_HOURS', 'BAD_PHONE', 'PAST_DATE', 'NO_DATES'];

/** Lleva un error de la API al campo que corresponde (o al aviso de choque). Lo usan el alta y la edición. */
export function showRecurringError(e: unknown, form: Form, setClash: (msg: string) => void) {
  if (!(e instanceof ApiError)) return;
  if (e.code === 'RECURRING_CLASH') setClash(e.message);
  else if (e.code === 'OUTSIDE_HOURS') form.setError('time', { message: e.message });
  else if (e.code === 'BAD_PHONE') form.setError('customerPhone', { message: e.message });
  else if (e.code === 'PAST_DATE' || e.code === 'NO_DATES') form.setError('startsOn', { message: e.message });
}

export const unhandledError = (e: Error | null) => (e instanceof ApiError && HANDLED.includes(e.code) ? null : e);

/**
 * Los campos de un turno fijo: cancha, día, semanas del mes, hora, duración, cliente, nombre y precio. El alta suma
 * "desde" y "hasta" (`withDates`); en la edición rige desde ya. Abajo, las próximas fechas y los avisos de error.
 */
export function RecurringFields({
  form,
  courts,
  today,
  timezone,
  withDates,
  until,
  clash,
  apiError,
  children,
}: {
  form: Form;
  courts: PanelCourt[];
  today: string;
  timezone: string;
  withDates: boolean;
  /** Edición: la fecha de fin que ya tiene el turno fijo (las próximas fechas no pasan de ahí). */
  until?: string | null;
  clash: string | null;
  apiError: Error | null;
  /** Edición con cambio de horario: "¿desde cuándo?" y la vista previa, en lugar de las próximas fechas. */
  children?: React.ReactNode;
}) {
  const { register, setValue, formState, control } = form;
  // En un celular chico el aviso aparecía debajo del borde y parecía que "Guardar" no hizo nada.
  const clashRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (clash) clashRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [clash]);

  const [courtId, dayOfWeek, time, duration, weeks, startsOn, endsOn] = useWatch({
    control,
    name: ['courtId', 'dayOfWeek', 'time', 'durationMinutes', 'weeksOfMonth', 'startsOn', 'endsOn'],
  });
  const court = courts.find((c) => c.id === courtId);
  const day = Number(dayOfWeek);
  const times = court ? startTimes(court, day) : [];
  const durations = court ? [court.slotMinutes, court.slotMinutes * 2] : [60, 120];
  // Hoy a una hora que ya pasó no se agenda: la primera fecha es la próxima.
  const nowTime = formatTime(new Date().toISOString(), timezone);
  const from = withDates ? startsOn : today;
  const last = withDates ? (typeof endsOn === 'string' && endsOn ? endsOn : undefined) : (until ?? undefined);
  const preview =
    /^\d{4}-\d{2}-\d{2}$/.test(from ?? '') && weeks?.length
      ? nextDates(day, from, last, 5, weeks)
          .filter((d) => !(d === today && time && time <= nowTime))
          .slice(0, 4)
      : [];

  const err = (name: keyof RecurringForm) =>
    formState.errors[name] ? (
      <span id={`rec-${name}-error`} className={errorText}>
        {String(formState.errors[name]?.message)}
      </span>
    ) : null;
  // El error está dentro del <label>: ya forma parte del nombre del campo, no se repite con aria-describedby.
  const invalid = (name: keyof RecurringForm) => ({ 'aria-invalid': !!formState.errors[name] });

  return (
    <>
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
        <legend className="mb-1.5 text-sm font-semibold">Día</legend>
        <div className="grid grid-cols-7 gap-0.5">
          {WEEK.map(({ day: d, label }) => (
            <button
              key={d}
              type="button"
              aria-pressed={day === d}
              aria-label={DAY_NAMES[d]}
              onClick={() => {
                setValue('dayOfWeek', d, { shouldDirty: true });
                setValue('time', '');
              }}
              className={cn(
                'h-11 rounded-xl border-[1.5px] text-sm font-semibold',
                day === d ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <WeeksOfMonthField
        dayOfWeek={day}
        value={weeks ?? []}
        onChange={(w) => setValue('weeksOfMonth', w, { shouldValidate: true, shouldDirty: true })}
        error={formState.errors.weeksOfMonth?.message}
      />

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
            <Chip
              key={d}
              active={Number(duration) === d}
              onClick={() => setValue('durationMinutes', d, { shouldDirty: true })}
            >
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

      {withDates && (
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
      )}
      {!withDates && err('startsOn')}

      {children}
      {!children && preview.length > 0 && (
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
          {clash} Elegí otro horario, otra cancha
          {withDates ? ', o que empiece después de esa fecha' : ' u otras semanas'}.
        </p>
      )}
      {apiError && (
        <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive">
          {apiError.message}
        </p>
      )}
    </>
  );
}
