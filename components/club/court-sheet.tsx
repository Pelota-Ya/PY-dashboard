'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { ScheduleFields } from '@/components/club/schedule-fields';
import { DraftNotice } from '@/components/draft-notice';
import { Sheet } from '@/components/sheet';
import { Button, inputClass } from '@/components/ui-pasto';
import { useDraft } from '@/hooks/use-draft';
import { ApiError } from '@/lib/api-client';
import { FEE_DROP_NOTE } from '@/lib/court-deletion';
import {
  type CourtForm,
  courtSchema,
  type CourtValues,
  SLOT_MINUTES,
  SPORTS,
  toCourtForm,
  toCourtInput,
} from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import type { PanelCourt } from '@/lib/types/panel';
import { newUuid } from '@/lib/uuid';

/** Avisos que se confirman tocando "Guardar igual". */
type Warning = { kind: 'zero' | 'outside'; message: string } | null;

/** Alta (sin `court`) o edición de una cancha, con sus horarios y precios. Solo el dueño llega acá. */
export function CourtSheet({
  clubId,
  court,
  courts,
  onClose,
  onDelete,
}: {
  clubId: string;
  court?: PanelCourt;
  courts: PanelCourt[];
  onClose: () => void;
  /** Solo en edición: abre la confirmación de borrado (y cierra esta hoja sin guardar). */
  onDelete?: () => void;
}) {
  // Lo genera el formulario: si se corta la señal y reintenta, la API no la crea dos veces.
  const [id] = useState(newUuid);
  const [warning, setWarning] = useState<Warning>(null);
  const form = useForm<CourtForm, unknown, CourtValues>({
    mode: 'onTouched',
    resolver: zodResolver(courtSchema),
    defaultValues: toCourtForm(court, courts.at(-1), courts.length),
  });
  const { register, handleSubmit, formState } = form;
  // Leído en el render: react-hook-form solo calcula isDirty si alguien lo lee mientras renderiza.
  const { isDirty } = formState;
  const active = useWatch({ control: form.control, name: 'active' });
  // Borrador solo al agregar: en una edición, uno viejo pisaría lo que cambió otro.
  const draft = useDraft(court ? null : `court:${clubId}`, form);
  // Si cambia algo después de un aviso, el aviso y "Guardar igual" se van.
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => setWarning(null) }), [form]);

  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: ({ v, confirmOutside }: { v: CourtValues; confirmOutside: boolean }) =>
      court
        ? clubService.updateCourt(clubId, court.id, { ...toCourtInput(v), active: v.active, confirmOutside })
        : clubService.createCourt(clubId, { id, ...toCourtInput(v) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courts', clubId] });
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      toast.success(court ? 'Cancha guardada' : 'Cancha agregada');
      draft.clear();
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'BOOKINGS_OUTSIDE_SCHEDULE')
        setWarning({ kind: 'outside', message: e.message });
    },
  });
  const apiError =
    save.error instanceof ApiError && save.error.code === 'BOOKINGS_OUTSIDE_SCHEDULE' ? null : save.error;

  function submit(v: CourtValues) {
    if (!warning && v.schedule.some((b) => b.price === 0)) {
      setWarning({ kind: 'zero', message: 'Hay un horario con precio $0: en la web se va a ver gratis.' });
      return;
    }
    save.mutate({ v, confirmOutside: warning?.kind === 'outside' });
  }

  function close() {
    if (court && isDirty && !window.confirm('Tenés cambios sin guardar. ¿Salir igual?')) return;
    onClose();
  }

  return (
    <Sheet title={court ? 'Editar cancha' : 'Nueva cancha'} onClose={close}>
      <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
        {draft.restored && <DraftNotice onDiscard={draft.discard} />}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Nombre</span>
          <input
            {...register('name')}
            maxLength={60}
            autoComplete="off"
            aria-invalid={!!formState.errors.name}
            className={inputClass}
          />
          {formState.errors.name && (
            <span className="text-[13px] text-destructive">{formState.errors.name.message}</span>
          )}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Detalle (opcional)</span>
          <input
            {...register('description')}
            autoComplete="off"
            maxLength={100}
            placeholder="Sintético · techada"
            aria-invalid={!!formState.errors.description}
            className={inputClass}
          />
          {formState.errors.description && (
            <span className="text-[13px] text-destructive">{formState.errors.description.message}</span>
          )}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Deporte</span>
            <select {...register('sportCode')} className={inputClass}>
              {Object.entries(SPORTS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Turno de</span>
            <select {...register('slotMinutes', { valueAsNumber: true })} className={inputClass}>
              {SLOT_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {/* plural-ok: SLOT_MINUTES va de 30 a 120 */}
                  {m} minutos
                </option>
              ))}
            </select>
          </label>
        </div>

        <ScheduleFields form={form} />

        {court && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" {...register('active')} className="size-5 accent-[var(--primary)]" />
            <span>
              <b className="block">Se puede reservar</b>
              <span className="text-[13px] text-muted-foreground">
                Destildala para sacarla de la web y de la agenda. No se borra.
              </span>
            </span>
          </label>
        )}
        {court?.active && (
          <p role="status" className="text-sm empty:sr-only">
            {!active && FEE_DROP_NOTE}
          </p>
        )}

        {warning && (
          <p role="alert" className="rounded-[var(--radius)] border border-warning/50 bg-warning-soft p-3 text-sm">
            {warning.message} Si está bien, tocá <b>Guardar igual</b>.
          </p>
        )}
        {apiError && (
          <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive">
            {apiError.message}
          </p>
        )}

        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Guardando…' : warning ? 'Guardar igual' : court ? 'Guardar cambios' : 'Agregar cancha'}
        </Button>
        {court && onDelete && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => {
              if (isDirty && !window.confirm('Tenés cambios sin guardar. ¿Seguir sin guardarlos?')) return;
              onDelete();
            }}
            className="inline-flex h-11 items-center justify-center gap-2 self-center rounded-[var(--radius)] px-4 text-[15px] font-semibold text-destructive hover:bg-destructive/10 focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-50 [&_svg]:size-5"
          >
            <Trash2 aria-hidden /> Borrar cancha
          </button>
        )}
      </form>
    </Sheet>
  );
}
