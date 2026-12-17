'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { EditPreview } from '@/components/recurring/edit-preview';
import { FromDateField } from '@/components/recurring/from-date-field';
import { NotifyChange } from '@/components/recurring/notify-change';
import { RecurringFields, showRecurringError, unhandledError } from '@/components/recurring/recurring-fields';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { addDays, formatDayShort, formatTime } from '@/lib/format';
import { nextDates, repeatSummary } from '@/lib/recurring';
import { MAX_DAYS_AHEAD } from '@/lib/recurring';
import { toTime } from '@/lib/schemas/court';
import {
  type RecurringForm,
  recurringSchema,
  recurringToForm,
  type RecurringValues,
  schedulePatch,
  toRecurringPatch,
} from '@/lib/schemas/recurring';
import { clubService, recurringService } from '@/lib/services/panel.service';
import type { PanelCourt, RecurringBooking, RecurringPreview } from '@/lib/types/panel';
import { cn } from '@/lib/utils';
import { recurringChangeNotice } from '@/lib/whatsapp';

/**
 * Editar un turno fijo sin darlo de baja: horario, semanas del mes, cancha, cliente, nombre o precio. Si cambia el
 * horario, se elige desde cuándo y se ve cómo quedan las próximas fechas antes de guardar.
 */
export function RecurringEditSheet({
  clubId,
  rule: current,
  courts,
  timezone,
  today,
  onClose,
}: {
  clubId: string;
  rule: RecurringBooking;
  courts: PanelCourt[];
  timezone: string;
  today: string;
  /** Si se guardó, con el id del turno fijo que quedó con el cambio (otro, si el cambio empieza más adelante). */
  onClose: (savedId?: string) => void;
}) {
  // Tal como estaba al abrir: si otro encargado lo cambia mientras tanto, eso no cuenta como un cambio de este.
  const [rule] = useState(current);
  const [clash, setClash] = useState<string | null>(null);
  // Se guardó un cambio de horario: en vez de cerrar, se ofrece avisarle al cliente.
  const [saved, setSaved] = useState<RecurringBooking | null>(null);
  const form = useForm<RecurringForm, unknown, RecurringValues>({
    mode: 'onTouched',
    resolver: zodResolver(recurringSchema),
    defaultValues: recurringToForm(rule, today),
  });
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => setClash(null) }), [form]);
  const title = `Editar · ${rule.label ?? rule.customer.name}`;

  // Sus próximas fechas como está hoy: de ahí sale el "¿desde cuándo?", que arranca en la primera.
  const [dates] = useState(() => {
    const nowTime = formatTime(new Date().toISOString(), timezone);
    const from = rule.startsOn > today ? rule.startsOn : today;
    return nextDates(rule.dayOfWeek, from, rule.endsOn ?? undefined, 5, rule.weeksOfMonth)
      .filter((d) => !(d === today && toTime(rule.startMinute) <= nowTime))
      .slice(0, 4);
  });
  const [fromDate, setFromDate] = useState(dates[0] ?? today);

  const [courtId, dayOfWeek, time, durationMinutes, weeksOfMonth] = useWatch({
    control: form.control,
    name: ['courtId', 'dayOfWeek', 'time', 'durationMinutes', 'weeksOfMonth'],
  });
  // null: no cambió el horario, o falta elegir algo (la hora, al menos una semana).
  const schedule = schedulePatch(rule, { courtId, dayOfWeek, time, durationMinutes, weeksOfMonth });
  const preview = useQuery({
    queryKey: ['recurring-preview', clubId, rule.id, schedule, fromDate],
    queryFn: () => recurringService.preview(clubId, rule.id, { ...schedule, fromDate }),
    enabled: schedule !== null && !saved,
    placeholderData: keepPreviousData,
    // Siempre fresco: mientras elige pudo entrar otra reserva.
    staleTime: 0,
    gcTime: 0,
  });

  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: ({ v, reschedules }: { v: RecurringValues; reschedules: boolean }) =>
      recurringService.update(clubId, rule.id, { ...toRecurringPatch(rule, v), ...(reschedules && { fromDate }) }),
    onSuccess: async ({ recurringBooking }, { reschedules }) => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
      // Se espera la lista nueva: al volver al detalle, el turno fijo que quedó ya tiene que estar.
      await qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      if (reschedules) setSaved(recurringBooking);
      else {
        toast.success('Cambios guardados');
        onClose(recurringBooking.id);
      }
    },
    onError: (e) => {
      showRecurringError(e, form, setClash);
      // Pudo entrar otra reserva en el medio: que la lista de fechas no siga diciendo "libre".
      void qc.invalidateQueries({ queryKey: ['recurring-preview', clubId, rule.id] });
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
    },
  });

  if (saved) {
    const summary = repeatSummary(saved.dayOfWeek, saved.weeksOfMonth);
    const repeat = summary.charAt(0).toLowerCase() + summary.slice(1);
    // `upcoming` llega a 4 semanas: si el cambio empieza después, se calcula su primera fecha.
    const since = fromDate > saved.startsOn ? fromDate : saved.startsOn;
    const from = formatDayShort(
      saved.upcoming.find((u) => !u.moved && u.status !== 'skipped' && u.status !== 'blocked')?.date ??
        nextDates(saved.dayOfWeek, since, saved.endsOn ?? undefined, 1, saved.weeksOfMonth)[0] ??
        fromDate,
    );
    const done = () => onClose(saved.id);
    return (
      <Sheet title={title} onClose={done}>
        <NotifyChange
          title={`Cambios guardados. Desde el ${from}: ${repeat} a las ${toTime(saved.startMinute)} en ${saved.courtName}.`}
          customer={saved.customer}
          message={recurringChangeNotice({
            customerName: saved.customer.name,
            clubName: club.data?.name ?? 'el club',
            from,
            repeat,
            time: toTime(saved.startMinute),
            courtName: saved.courtName,
          })}
          clubSlug={club.data?.slug}
          onDone={done}
        />
      </Sheet>
    );
  }

  const { isDirty } = form.formState;
  const close = () => {
    if (isDirty && !window.confirm('Tenés cambios sin guardar. ¿Salir igual?')) return;
    onClose();
  };
  const blocked = schedule !== null && !preview.isPlaceholderData && !!preview.data?.problem;
  // Sin ver cómo quedan las fechas no se guarda (salvo que la vista previa falle: igual chequea la API).
  const waiting = schedule !== null && !preview.error && (!preview.data || preview.isPlaceholderData);
  // Si la vista previa falla, el error va en la línea del botón (en un celular chico la lista queda fuera de la pantalla).
  const previewError = schedule ? preview.error : null;
  const hint = previewError
    ? `No pudimos ver si el horario está libre. ${previewError.message} Al guardar lo chequeamos igual.`
    : schedule && saveHint(preview.isPlaceholderData ? undefined : preview.data, fromDate);
  return (
    <Sheet title={title} onClose={close}>
      <form
        onSubmit={form.handleSubmit((v) => save.mutate({ v, reschedules: schedule !== null }))}
        noValidate
        className="flex flex-col gap-4"
      >
        <RecurringFields
          form={form}
          courts={courts}
          today={today}
          timezone={timezone}
          withDates={false}
          until={rule.endsOn}
          clash={clash}
          apiError={unhandledError(save.error)}
        >
          {schedule && (
            <>
              <FromDateField
                dates={dates}
                value={fromDate}
                min={today}
                max={rule.endsOn ?? addDays(today, MAX_DAYS_AHEAD)}
                onChange={setFromDate}
              />
              {!previewError && (
                <EditPreview preview={preview.data} loading={preview.isPlaceholderData} timezone={timezone} />
              )}
            </>
          )}
        </RecurringFields>
        {/* Fijo abajo: al tocar una hora se ve enseguida si se puede guardar, sin bajar hasta la lista de fechas. */}
        <div className="sticky bottom-0 -mx-5 border-t bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {hint && (
            <p
              // Otro elemento al pasar a error: un `role="alert"` recién montado es el que se anuncia.
              key={previewError ? 'error' : 'status'}
              role={previewError ? 'alert' : 'status'}
              className={cn(
                'mb-2 text-sm',
                blocked
                  ? 'font-semibold text-destructive'
                  : previewError
                    ? 'text-destructive'
                    : 'text-muted-foreground',
              )}
            >
              {hint}
            </p>
          )}
          <Button type="submit" disabled={save.isPending || !isDirty || blocked || waiting}>
            {save.isPending ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Una línea arriba del botón: si se puede guardar, y si no, por qué. El detalle está en la lista de fechas. */
function saveHint(p: RecurringPreview | undefined, fromDate: string): string {
  if (!p) return 'Buscando si está libre…';
  const clash = p.dates.find((d) => d.status === 'clash');
  if (clash) return `El ${formatDayShort(clash.date)} está ocupado: elegí otro horario u otra fecha de inicio.`;
  // Ocupada más allá de las fechas de la lista: el mensaje de la API dice cuál.
  if (p.problem?.code === 'RECURRING_CLASH') return `${p.problem.message} Elegí otro horario u otra fecha de inicio.`;
  if (p.problem) return p.problem.message;
  const cancelled = p.dates.filter((d) => d.status === 'cancelled').length;
  return `Cambia desde el ${formatDayShort(fromDate)}.${cancelled > 0 ? ` Se ${cancelled === 1 ? 'cancela 1 fecha' : `cancelan ${cancelled} fechas`}: mirá la lista.` : ''}`;
}
