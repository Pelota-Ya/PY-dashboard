'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { type AgendaCache, patchBooking } from '@/lib/agenda-cache';
import { formatPrice } from '@/lib/format';
import { playersText } from '@/lib/payments';
import { type NewPayment, paymentsService } from '@/lib/services/payments.service';
import type { PanelBooking } from '@/lib/types/panel';

type AddVars = { bookingId: string; body: NewPayment; onDone?: () => void };

/** Lo que falta cobrar. Va bajo ['agenda', clubId]: todo lo que refresca la agenda (terminó, canceló, no vino) lo refresca. */
export const usePendingPayments = (clubId: string) =>
  useQuery({
    queryKey: ['agenda', clubId, 'payments'],
    queryFn: () => paymentsService.pending(clubId),
    refetchOnWindowFocus: false, // La refresca useClubRefresh.
  });

/** Anotar un pago (con "Deshacer"), anularlo y cambiar cuántos juegan. */
export function useTurnPayments(clubId: string) {
  const qc = useQueryClient();
  // Doble toque rápido: el botón se deshabilita recién en el próximo render, y acá anotaría la plata dos veces.
  const busy = useRef(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['agenda', clubId] });
  const patch = (b: PanelBooking) => {
    qc.setQueriesData<AgendaCache>({ queryKey: ['agenda', clubId] }, (a) => patchBooking(a, b));
    // Se espera: los botones vuelven recién con lo que falta ya actualizado.
    return refresh();
  };
  const onError = (e: Error) => {
    toast.error(e.message);
    // Otro encargado pudo haber anotado un pago, o el turno ya no se cobra: se muestra cómo quedó.
    return refresh();
  };

  const annul = useMutation({
    mutationFn: (v: { bookingId: string; paymentId: string }) => paymentsService.void(clubId, v.bookingId, v.paymentId),
    onSuccess: (b) => {
      toast.success('Pago anulado', { toasterId: 'bottom' });
      return patch(b);
    },
    onError,
  });

  const add = useMutation({
    mutationFn: ({ bookingId, body }: AddVars) => paymentsService.add(clubId, bookingId, body),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: async (r, v) => {
      toast.success(`Anotado: ${playersText(v.body.players)}, ${formatPrice(r.amount)}`, {
        action: {
          label: 'Deshacer',
          onClick: () => annul.mutate({ bookingId: v.bookingId, paymentId: r.paymentId }),
        },
        duration: 8_000,
        toasterId: 'bottom',
      });
      await patch(r.booking);
      v.onDone?.();
    },
    onError,
  });

  const players = useMutation({
    mutationFn: (v: { bookingId: string; players: number }) =>
      paymentsService.setPlayers(clubId, v.bookingId, v.players),
    onSuccess: patch,
    onError,
  });

  return {
    add: (v: AddVars) => {
      if (busy.current) return;
      busy.current = true;
      add.mutate(v);
    },
    annul: annul.mutate,
    setPlayers: players.mutate,
    pending: add.isPending || annul.isPending || players.isPending,
  };
}
