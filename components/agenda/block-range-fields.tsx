'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Chip, inputClass } from '@/components/ui-pasto';
import { toggleCourt } from '@/lib/block-range';
import { BLOCK_REASONS, type BlockRangeForm } from '@/lib/schemas/block-range';

/** Campos de "Bloquear varios": canchas, desde–hasta, todo el día u horario, y motivo. */
export function BlockRangeFields({
  form,
  courts,
  today,
}: {
  form: UseFormReturn<BlockRangeForm>;
  courts: { id: string; name: string }[];
  today: string;
}) {
  const { register, watch, setValue, formState } = form;
  const selected = watch('courtIds');
  const allDay = watch('allDay');
  const reason = watch('reason');
  const all = selected.length === courts.length;
  const pick = (ids: string[]) =>
    setValue('courtIds', ids, { shouldDirty: true, shouldValidate: formState.isSubmitted });

  const err = (name: keyof BlockRangeForm) =>
    formState.errors[name] ? (
      <span id={`${name}-error`} role="alert" className="text-[13px] text-destructive">
        {String(formState.errors[name]?.message)}
      </span>
    ) : null;
  const described = (name: keyof BlockRangeForm) => ({
    'aria-invalid': !!formState.errors[name],
    'aria-describedby': formState.errors[name] ? `${name}-error` : undefined,
  });

  return (
    <>
      <fieldset
        className="flex flex-col gap-1.5"
        aria-invalid={!!formState.errors.courtIds}
        aria-describedby={formState.errors.courtIds ? 'courtIds-error' : undefined}
      >
        <legend className="mb-1.5 text-sm font-semibold">Canchas</legend>
        <div className="flex flex-wrap gap-2">
          {courts.length > 1 && (
            <Chip active={all} aria-pressed={all} onClick={() => pick(all ? [] : courts.map((c) => c.id))}>
              Todas
            </Chip>
          )}
          {courts.map((c) => (
            <Chip
              key={c.id}
              active={selected.includes(c.id)}
              aria-pressed={selected.includes(c.id)}
              onClick={() => pick(toggleCourt(selected, c.id))}
            >
              {c.name}
            </Chip>
          ))}
        </div>
        {err('courtIds')}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Desde</span>
          <input
            type="date"
            min={today}
            {...register('fromDate', {
              onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                // Un día de lluvia es un solo día: "Hasta" acompaña a "Desde" si quedaba antes.
                if (watch('toDate') < e.target.value) setValue('toDate', e.target.value, { shouldDirty: true });
              },
            })}
            {...described('fromDate')}
            className={inputClass}
          />
          {err('fromDate')}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Hasta</span>
          <input
            type="date"
            min={watch('fromDate') || today}
            {...register('toDate')}
            {...described('toDate')}
            className={inputClass}
          />
          {err('toDate')}
        </label>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Horario</span>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Horario">
          <Chip
            role="radio"
            aria-checked={allDay}
            active={allDay}
            className="justify-center"
            onClick={() => setValue('allDay', true, { shouldDirty: true })}
          >
            Todo el día
          </Chip>
          <Chip
            role="radio"
            aria-checked={!allDay}
            active={!allDay}
            className="justify-center"
            onClick={() => setValue('allDay', false, { shouldDirty: true })}
          >
            Un horario
          </Chip>
        </div>
        {allDay ? (
          <p className="text-[13px] text-muted-foreground">Desde que abre hasta que cierra cada cancha.</p>
        ) : (
          <div className="mt-1 grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold">Desde las</span>
              <input
                type="time"
                step={900}
                {...register('startTime')}
                {...described('startTime')}
                className={inputClass}
              />
              {err('startTime')}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold">Hasta las</span>
              <input type="time" step={900} {...register('endTime')} {...described('endTime')} className={inputClass} />
              {err('endTime')}
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="block-reason" className="text-sm font-semibold">
          Motivo
        </label>
        <div className="flex flex-wrap gap-2">
          {BLOCK_REASONS.map((r) => (
            <Chip
              key={r}
              active={reason === r}
              aria-pressed={reason === r}
              onClick={() => setValue('reason', r, { shouldDirty: true, shouldValidate: formState.isSubmitted })}
            >
              {r}
            </Chip>
          ))}
        </div>
        <input
          id="block-reason"
          {...register('reason')}
          maxLength={80}
          placeholder="U otro motivo"
          {...described('reason')}
          className={inputClass}
        />
        {err('reason')}
      </div>
    </>
  );
}
