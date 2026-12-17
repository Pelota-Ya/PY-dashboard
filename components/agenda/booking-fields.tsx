'use client';

import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { inputClass } from '@/components/ui-pasto';
import { cn } from '@/lib/utils';
import { inputRule } from '@/lib/input-rules';
import type { ManualBookingForm, manualBookingSchema } from '@/lib/schemas/booking';

type Form = UseFormReturn<ManualBookingForm, unknown, z.output<typeof manualBookingSchema>>;

const fieldError = (form: Form, name: 'customerName' | 'customerPhone' | 'price') =>
  form.formState.errors[name] ? (
    <span id={`${name}-error`} className="text-[13px] text-destructive">
      {String(form.formState.errors[name]?.message)}
    </span>
  ) : null;

/** Nombre y celular del cliente en "Nuevo turno". */
export function CustomerFields({ form }: { form: Form }) {
  const { register, formState } = form;
  const err = (name: 'customerName' | 'customerPhone') => fieldError(form, name);
  return (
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
  );
}

/** Precio del turno: se precarga el de la franja y el encargado lo puede cambiar (descuento, amigo del club). */
export function PriceField({ form }: { form: Form }) {
  const { register, formState } = form;
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center justify-between gap-4">
        <span>
          <b className="block">Precio</b>
          <span className="text-[13px] text-muted-foreground">Se calcula con la franja y la duración</span>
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
      {fieldError(form, 'price')}
    </div>
  );
}
