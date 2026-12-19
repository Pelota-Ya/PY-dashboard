'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { isWholePhone, knownCustomerHint, matchByPhone } from '@/lib/known-customer';
import type { ManualBookingForm, manualBookingSchema } from '@/lib/schemas/booking';
import { customersService } from '@/lib/services/panel.service';

type Form = UseFormReturn<ManualBookingForm, unknown, z.output<typeof manualBookingSchema>>;

/**
 * Si el celular ya es de un cliente del club: sin nombre escrito, lo completa; con otro nombre, avisa de quién es
 * (al guardar, la API le pone el nombre nuevo en todos sus turnos). Si la búsqueda falla no dice nada: es una ayuda.
 */
export function KnownCustomerNotice({ clubId, form }: { clubId: string; form: Form }) {
  const phone = form.watch('customerPhone') ?? '';
  const name = form.watch('customerName') ?? '';
  // Busca cuando deja de escribir el número.
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(isWholePhone(phone) ? phone.trim() : ''), 400);
    return () => clearTimeout(t);
  }, [phone]);
  const search = useQuery({
    queryKey: ['customer-by-phone', clubId, query],
    queryFn: () => customersService.list(clubId, query, 0),
    enabled: query !== '',
    staleTime: 60_000,
    retry: false,
  });
  // Contra el número de ahora: si lo cambió mientras buscaba, el resultado viejo no coincide.
  const found = search.data ? matchByPhone(phone, search.data.items) : null;
  const hint = knownCustomerHint(found, name);

  const [filled, setFilled] = useState<string | null>(null);
  const { setValue } = form;
  useEffect(() => {
    if (hint?.type !== 'fill' || !found || filled === found.id) return;
    setFilled(found.id);
    setValue('customerName', found.name, { shouldValidate: true, shouldDirty: true });
  }, [hint?.type, found, filled, setValue]);

  if (hint?.type === 'differs')
    return (
      <div
        role="status"
        className="flex flex-col gap-1 rounded-[var(--radius)] border border-warning/50 bg-warning-soft py-2 pr-1 pl-3 text-sm"
      >
        <span>
          Este celular es de <strong>{hint.name}</strong>. Si guardás con otro nombre, se le cambia en todos sus turnos.
        </span>
        <button
          type="button"
          onClick={() => setValue('customerName', hint.name, { shouldValidate: true, shouldDirty: true })}
          className="h-11 self-start rounded-[var(--radius)] px-3 font-semibold text-primary hover:bg-primary/10 focus-visible:ring-4 focus-visible:ring-ring/25"
        >
          Usar {hint.name}
        </button>
      </div>
    );
  if (found && filled === found.id && !hint)
    return (
      <p role="status" className="-mt-2 text-[13px] text-muted-foreground">
        Ya es cliente del club: completamos el nombre.
      </p>
    );
  return null;
}
