'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { bookingsService } from '@/lib/services/panel.service';
import { type AgendaCache, patchBooking } from '@/lib/agenda-cache';
import { formatPrice } from '@/lib/format';
import type { PanelBooking } from '@/lib/types/panel';

type StartVars = { booking: PanelBooking; courtName: string };
/** `startedAt`: a qué hora empezaron, si no es ahora. */
type StartAtVars = StartVars & { startedAt?: string };
type UnstartVars = { booking: PanelBooking; auto?: boolean };
/** `onCharge`: si quedó plata por cobrar, el aviso lo dice y ofrece "Cobrar". */
type EndVars = StartVars & { onCharge?: (b: PanelBooking) => void };

/**
 * "Empezó", "Terminó" y sus deshacer. "Empezó" no muestra aviso (se saca desde el detalle: "No empezó"); "Terminó" sí,
 * con "Deshacer". La agenda se actualiza en el momento (sin esperar el refresco).
 */
export function useStartTurn(clubId: string) {
  const qc = useQueryClient();
  // Doble toque rápido: el botón se deshabilita recién en el próximo render.
  const busy = useRef(false);
  const patch = (b: PanelBooking) => {
    // Bajo ['agenda', clubId] también están la Semana y el Mes: cada uno con su forma.
    qc.setQueriesData<AgendaCache>({ queryKey: ['agenda', clubId] }, (a) => patchBooking(a, b));
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
  };

  const unstart = useMutation({
    mutationFn: ({ booking }: UnstartVars) => bookingsService.unstart(clubId, booking.id),
    onSuccess: (b, { auto }) => {
      patch(b);
      toast.success(auto ? 'Listo, cuenta desde la hora reservada' : 'Listo, el turno vuelve a esperar');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const start = useMutation({
    mutationFn: ({ booking, startedAt }: StartAtVars) => bookingsService.start(clubId, booking.id, startedAt),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: patch,
    onError: (e: Error) => toast.error(e.message),
  });

  const unend = useMutation({
    mutationFn: (b: PanelBooking) => bookingsService.unend(clubId, b.id),
    onSuccess: (b) => {
      patch(b);
      toast.success('Listo, el turno vuelve a verse');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const end = useMutation({
    mutationFn: ({ booking }: EndVars) => bookingsService.end(clubId, booking.id),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: (b, v) => {
      patch(b);
      const { onCharge } = v;
      // Había arrancado solo: "Terminó" guardó también el inicio. Se sacan las dos marcas, si no quedaría como "vino".
      const undo = {
        label: 'Deshacer',
        onClick: () => (v.booking.startedAt ? unend.mutate(b) : unstart.mutate({ booking: b, auto: true })),
      };
      const owes = !!onCharge && !!b.paymentStatus && b.dueAmount > 0;
      toast.success(
        owes ? `${v.courtName} libre. Falta cobrar ${formatPrice(b.dueAmount)}` : `${v.courtName} quedó libre`,
        {
          ...(owes ? { action: { label: 'Cobrar', onClick: () => onCharge(b) }, cancel: undo } : { action: undo }),
          duration: 8_000,
          toasterId: 'bottom',
        },
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    end: (v: EndVars) => {
      if (busy.current) return;
      busy.current = true;
      end.mutate(v);
    },
    start: (v: StartAtVars) => {
      if (busy.current) return;
      busy.current = true;
      start.mutate(v);
    },
    /** `auto`: en una cancha automática, el contador vuelve a la hora reservada. */
    unstart: (booking: PanelBooking, auto = false) => unstart.mutate({ booking, auto }),
    unend: (b: PanelBooking) => unend.mutate(b),
    pending: start.isPending || unstart.isPending || end.isPending || unend.isPending,
  };
}
