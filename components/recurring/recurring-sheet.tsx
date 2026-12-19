'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { DraftNotice } from '@/components/draft-notice';
import { RecurringFields, showRecurringError, unhandledError } from '@/components/recurring/recurring-fields';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { useDraft } from '@/hooks/use-draft';
import { fitDraft } from '@/lib/draft';
import { EVERY_WEEK } from '@/lib/recurring';
import { type RecurringForm, recurringSchema, type RecurringValues, toRecurringInput } from '@/lib/schemas/recurring';
import { recurringService } from '@/lib/services/panel.service';
import type { PanelCourt } from '@/lib/types/panel';
import { newUuid } from '@/lib/uuid';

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
  const [id] = useState(newUuid);
  // Choque con otro turno: se muestra hasta que cambie algo del formulario.
  const [clash, setClash] = useState<string | null>(null);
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
      weeksOfMonth: [...EVERY_WEEK],
      customerName: '',
      customerPhone: '',
      label: '',
      price: '',
      startsOn: initial?.startsOn ?? today,
      endsOn: '',
    },
  });
  // Desde un hueco de la vista Semana manda el hueco; el resto viene del borrador. Un borrador de antes de las semanas
  // del mes no las trae: todas.
  const draft = useDraft(`recurring:${clubId}`, form, (saved) => ({
    ...fitDraft(saved, { slot: initial, courts, today }),
    weeksOfMonth: saved.weeksOfMonth?.length ? saved.weeksOfMonth : [...EVERY_WEEK],
  }));
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => setClash(null) }), [form]);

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
    onError: (e) => showRecurringError(e, form, setClash),
  });

  return (
    <Sheet title="Nuevo turno fijo" onClose={onClose}>
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex flex-col gap-4">
        {draft.restored && <DraftNotice onDiscard={draft.discard} />}
        <RecurringFields
          form={form}
          courts={courts}
          today={today}
          timezone={timezone}
          withDates
          clash={clash}
          apiError={unhandledError(save.error)}
        />
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Guardando…' : 'Guardar turno fijo'}
        </Button>
      </form>
    </Sheet>
  );
}
