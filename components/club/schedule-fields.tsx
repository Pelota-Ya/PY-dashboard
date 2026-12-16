'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Controller, useFieldArray, type UseFormReturn, useWatch } from 'react-hook-form';
import { Button, inputClass } from '@/components/ui-pasto';
import { type CourtForm, type CourtValues, EMPTY_BLOCK, lastSlotEnd, WEEK } from '@/lib/schemas/court';
import { cn } from '@/lib/utils';
import { inputRule } from '@/lib/input-rules';

const errorText = 'text-[13px] text-destructive';

/** Horarios y precios como los dicta el club: "todos los días de 9 a 18, $30.000; de 18 a 1, $38.000". */
export function ScheduleFields({ form }: { form: UseFormReturn<CourtForm, unknown, CourtValues> }) {
  const { register, formState, getValues } = form;
  const blocks = useFieldArray({ control: form.control, name: 'schedule' });
  const errors = formState.errors.schedule;
  const [schedule, slotMinutes] = useWatch({ control: form.control, name: ['schedule', 'slotMinutes'] });
  const lastEnds = schedule.map((b) => lastSlotEnd(b.from, b.to, slotMinutes));
  // Cada error tiene id y su campo lo nombra en aria-describedby: el lector de pantalla lo lee al enfocar el campo.
  const uid = useId();
  const errorId = (i: number, field: 'days' | 'from' | 'to' | 'price') => `${uid}-${i}-${field}-error`;
  const describedBy = (i: number, field: 'days' | 'from' | 'to' | 'price') =>
    errors?.[i]?.[field] ? errorId(i, field) : undefined;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-semibold">Horarios y precios</legend>
      {blocks.fields.map((f, i) => (
        <div key={f.id} className="flex flex-col gap-3 rounded-[var(--radius)] border p-3">
          <Controller
            control={form.control}
            name={`schedule.${i}.days`}
            render={({ field }) => (
              <div
                className="grid grid-cols-7 gap-1"
                role="group"
                aria-label="Días"
                aria-describedby={describedBy(i, 'days')}
              >
                {WEEK.map(({ day, label }) => {
                  const on = field.value.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? field.value.filter((d) => d !== day) : [...field.value, day])}
                      className={cn(
                        'h-11 rounded-xl border-[1.5px] text-sm font-semibold',
                        on ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground',
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          />
          {errors?.[i]?.days && (
            <p id={errorId(i, 'days')} role="alert" className={errorText}>
              {errors[i].days.message}
            </p>
          )}
          {/* El error va fuera del <label>: adentro entraba en el nombre del campo y el lector lo leía dos veces. */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Desde</span>
                <input
                  {...register(`schedule.${i}.from`)}
                  type="time"
                  aria-invalid={!!errors?.[i]?.from}
                  aria-describedby={describedBy(i, 'from')}
                  className={inputClass}
                />
              </label>
              {errors?.[i]?.from && (
                <span id={errorId(i, 'from')} className={errorText}>
                  {errors[i].from.message}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Hasta</span>
                <input
                  {...register(`schedule.${i}.to`)}
                  type="time"
                  aria-invalid={!!errors?.[i]?.to}
                  aria-describedby={describedBy(i, 'to')}
                  className={inputClass}
                />
              </label>
              {errors?.[i]?.to && (
                <span id={errorId(i, 'to')} className={errorText}>
                  {errors[i].to.message}
                </span>
              )}
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Precio del turno</span>
                <span className="relative">
                  <span aria-hidden className="absolute inset-y-0 left-3.5 grid place-items-center font-bold">
                    $
                  </span>
                  <input
                    {...register(`schedule.${i}.price`)}
                    {...inputRule('precio', 15)}
                    placeholder="30.000"
                    aria-invalid={!!errors?.[i]?.price}
                    aria-describedby={describedBy(i, 'price')}
                    className={cn(inputClass, 'pl-7 font-bold')}
                  />
                </span>
              </label>
              {errors?.[i]?.price && (
                <span id={errorId(i, 'price')} className={errorText}>
                  {errors[i].price.message}
                </span>
              )}
            </div>
          </div>
          {lastEnds[i] && (
            <p className="text-[13px] text-muted-foreground">
              {/* plural-ok: los turnos duran 30 minutos o más */}
              Con turnos de {slotMinutes} minutos, el último termina a las {lastEnds[i]}.
            </p>
          )}
          {blocks.fields.length > 1 && (
            <Button type="button" variant="ghost" size="md" className="self-start" onClick={() => blocks.remove(i)}>
              <Trash2 aria-hidden /> Quitar este horario
            </Button>
          )}
        </div>
      ))}
      {typeof errors?.message === 'string' && <p className={errorText}>{errors.message}</p>}
      <Button
        type="button"
        variant="ghost"
        size="md"
        // Lo más común es que el horario nuevo siga donde termina el anterior (la tarde, y después la noche más cara).
        onClick={() => {
          const last = getValues('schedule').at(-1);
          blocks.append({ ...EMPTY_BLOCK, days: last?.days ?? EMPTY_BLOCK.days, from: last?.to ?? EMPTY_BLOCK.from });
        }}
      >
        <Plus aria-hidden /> Agregar otro horario o precio
      </Button>
    </fieldset>
  );
}
