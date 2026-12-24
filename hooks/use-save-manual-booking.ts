'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { useRequestKey } from '@/hooks/use-request-key';
import { saveErrorAction } from '@/lib/manual-booking-errors';
import { manualBookingSchema, toApiInput, type ManualBookingForm } from '@/lib/schemas/booking';
import { bookingsService } from '@/lib/services/panel.service';
import type { Agenda } from '@/lib/types/panel';

type Values = z.output<typeof manualBookingSchema>;

/** Uno solo a la vez, y se cierra al guardar: un "Reintentar" viejo mandaría el pedido con la clave del siguiente. */
const RETRY_TOAST = 'manual-booking-retry';

/**
 * Guardar de la hoja de "Nuevo turno". Cada alta lleva una clave que sobrevive como el borrador: si se corta y el
 * encargado vuelve a tocar "Guardar" (aunque haya cerrado y abierto la hoja), la API devuelve el turno que ya creó en
 * vez de cargar otro.
 */
export function useSaveManualBooking({
  clubId,
  agenda,
  form,
  draft,
  onClose,
}: {
  clubId: string;
  agenda: Agenda;
  form: UseFormReturn<ManualBookingForm, unknown, Values>;
  draft: { clear: () => void; discard: () => void };
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const request = useRequestKey(`booking:${clubId}`);
  const refreshAgenda = () => void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
  /** Guardado (o ya lo estaba): el borrador y la clave no hacen falta más. */
  const finish = () => {
    toast.dismiss(RETRY_TOAST);
    draft.clear();
    request.renew();
    onClose();
  };

  const save = useMutation({
    mutationFn: (v: Values) => {
      request.keep();
      return bookingsService.create(clubId, toApiInput(v, agenda.timezone), request.key);
    },
    onSuccess: (_, v) => {
      refreshAgenda();
      // Un bloqueo cambia qué fechas de un turno fijo se pueden agendar.
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      toast.success(v.kind === 'block' ? 'Horario bloqueado' : 'Turno guardado');
      finish();
    },
    onError: (e: Error, v) => {
      const a = saveErrorAction(e, v.kind);
      if (a.type !== 'retry') toast.dismiss(RETRY_TOAST);
      if (a.type === 'field') {
        form.setError(a.field, { message: a.message });
        if (a.refresh) refreshAgenda();
      } else if (a.type === 'court-gone') {
        // La borraron mientras se cargaba el turno: la agenda nueva ya no la trae.
        form.setValue('courtId', agenda.courts.find((c) => c.id !== v.courtId)?.id ?? '');
        form.setValue('time', '');
        form.setError('courtId', { message: a.message });
        refreshAgenda();
      } else if (a.type === 'already-saved') {
        refreshAgenda();
        toast.warning(a.message);
        finish();
      } else if (a.type === 'new-request') {
        request.renew();
        toast.error(a.message);
      } else if (a.type === 'retry')
        // Desde el toast y no con el botón: si la agenda se refrescó, el botón puede estar frenado por el mismo turno.
        toast.error(a.message, {
          id: RETRY_TOAST,
          duration: 10_000,
          action: {
            label: 'Reintentar',
            onClick: (event) => {
              // Sonner cierra el toast al tocar la acción y, con un corte instantáneo, se llevaba el aviso nuevo (mismo
              // id). Queda abierto como "Guardando…" y lo reemplaza el resultado.
              event.preventDefault();
              toast.loading('Guardando…', { id: RETRY_TOAST, action: undefined }); // Sin botón: no se manda dos veces.
              save.mutate(v);
            },
          },
        });
      else toast.error(a.message);
    },
  });

  return {
    save,
    /** "Descartar" el borrador: lo que se cargue después es otro pedido. */
    discardDraft: () => {
      draft.discard();
      request.renew();
    },
  };
}
