'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui-pasto';
import { formatDayShort, formatPhone, formatTime, localDate } from '@/lib/format';
import { bookingsService, clubService } from '@/lib/services/panel.service';
import type { PanelBooking } from '@/lib/types/panel';

/**
 * Freno al acaparamiento: la hoja para revisar las reservas web de números nuevos que entraron de golpe. Se cancelan
 * las tildadas, o "Está todo bien" oculta el aviso. La abre el aviso de la campana.
 */
export function BurstReview({
  clubId,
  timezone,
  bookings,
  onClose,
}: {
  clubId: string;
  timezone: string;
  bookings: PanelBooking[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  // Se guardan las DESTILDADAS: si la lista se actualiza con la hoja abierta, lo nuevo aparece tildado
  // y lo que ya no está en la lista no se cuenta ni se envía.
  const [unchecked, setUnchecked] = useState<Set<string>>(() => new Set());
  const selected = bookings.map((b) => b.id).filter((id) => !unchecked.has(id));
  const plural = (n: number) => (n === 1 ? '1 reserva' : `${n} reservas`);
  const [confirming, setConfirming] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['alerts', clubId] });
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
    void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
  };
  const cancel = useMutation({
    mutationFn: () => bookingsService.cancelBatch(clubId, selected),
    onSuccess: (r) => {
      refresh();
      toast.success(r.cancelled === 1 ? '1 reserva cancelada' : `${r.cancelled} reservas canceladas`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const ack = useMutation({
    // "Está todo bien" vale para lo que el encargado VIO: si entró algo mientras revisaba, primero lo tiene que ver.
    mutationFn: async () => {
      const fresh = await clubService.alerts(clubId);
      const seen = new Set(bookings.map((b) => b.id));
      if (fresh.burst?.bookings.some((b) => !seen.has(b.id))) {
        qc.setQueryData(['alerts', clubId], fresh);
        throw new Error('Entraron reservas nuevas mientras revisabas. Miralas antes de confirmar.');
      }
      await clubService.ackBurst(clubId);
    },
    onSuccess: () => {
      refresh();
      toast.success('Listo, ocultamos el aviso');
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggle = (id: string) =>
    setUnchecked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Sheet title="Reservas de números nuevos" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Destildá las que reconozcas. Las tildadas se cancelan y el horario vuelve a quedar libre.
      </p>
      <ul className="mt-3 flex flex-col divide-y rounded-[var(--radius)] border">
        {bookings.map((b) => (
          <li key={b.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
              <input
                type="checkbox"
                className="size-5 accent-[var(--primary)]"
                checked={!unchecked.has(b.id)}
                onChange={() => toggle(b.id)}
              />
              <span className="min-w-0">
                <b className="block truncate">{b.submittedName ?? b.customer?.name ?? 'Sin nombre'}</b>
                <span className="text-[13px] text-muted-foreground">
                  {formatDayShort(localDate(b.startsAt, timezone))} · {formatTime(b.startsAt, timezone)}
                  {b.customer ? ` · ${formatPhone(b.customer.phone)}` : ''}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {confirming ? (
        <div className="mt-4 rounded-[var(--radius)] border border-destructive/30 p-3.5">
          <p className="font-semibold">¿Cancelar {plural(selected.length)}?</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="md" variant="danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
              Sí, cancelar
            </Button>
            <Button size="md" variant="ghost" onClick={() => setConfirming(false)}>
              No, volver
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <Button variant="danger" disabled={selected.length === 0} onClick={() => setConfirming(true)}>
            Cancelar {plural(selected.length)}
          </Button>
          <Button variant="ghost" disabled={ack.isPending} onClick={() => ack.mutate()}>
            Está todo bien, son reales
          </Button>
        </div>
      )}
    </Sheet>
  );
}
