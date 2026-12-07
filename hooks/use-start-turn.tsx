'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { StartedToast } from '@/components/turn-timer/started-toast';
import { formatTime } from '@/lib/format';
import { bookingsService } from '@/lib/services/panel.service';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

type StartVars = { booking: PanelBooking; courtName: string; at?: Date; quiet?: boolean };

/**
 * "Empezó", "Terminó" y sus deshacer. Al marcarlo aparece el aviso con "Deshacer" y "¿Empezaron antes?": un toque sin querer o
 * una hora equivocada se arreglan ahí mismo. La agenda se actualiza en el momento (sin esperar el refresco).
 */
export function useStartTurn(clubId: string, timezone: string) {
  const qc = useQueryClient();
  // Doble toque rápido: el botón se deshabilita recién en el próximo render.
  const busy = useRef(false);
  const patch = (b: PanelBooking) => {
    qc.setQueriesData<Agenda>({ queryKey: ['agenda', clubId] }, (a) =>
      a ? { ...a, bookings: a.bookings.map((x) => (x.id === b.id ? b : x)) } : a,
    );
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
  };

  const unstart = useMutation({
    mutationFn: (b: PanelBooking) => bookingsService.unstart(clubId, b.id),
    onSuccess: (b) => {
      patch(b);
      toast.success('Listo, el turno vuelve a esperar');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const start = useMutation({
    mutationFn: ({ booking, at }: StartVars) => bookingsService.start(clubId, booking.id, at?.toISOString()),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: (b, v) => {
      patch(b);
      if (v.quiet) {
        toast.success(`Corregido: empezó ${formatTime(b.startedAt!, timezone)}`);
        return;
      }
      toast.custom(
        (id) => (
          <StartedToast
            booking={b}
            courtName={v.courtName}
            timezone={timezone}
            onUndo={() => {
              toast.dismiss(id);
              unstart.mutate(b);
            }}
            onPick={(at) => {
              toast.dismiss(id);
              start.mutate({ booking: b, courtName: v.courtName, at, quiet: true });
            }}
          />
        ),
        // Abajo (arriba de la barra en vivo y la navegación), para no tapar la agenda ni el encabezado.
        { duration: 8_000, position: 'bottom-center' },
      );
    },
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
    mutationFn: ({ booking }: { booking: PanelBooking; courtName: string }) => bookingsService.end(clubId, booking.id),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: (b, v) => {
      patch(b);
      toast.success(`${v.courtName} quedó libre`, {
        action: { label: 'Deshacer', onClick: () => unend.mutate(b) },
        duration: 8_000,
        position: 'bottom-center',
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    end: (v: { booking: PanelBooking; courtName: string }) => {
      if (busy.current) return;
      busy.current = true;
      end.mutate(v);
    },
    start: (v: StartVars) => {
      if (busy.current) return;
      busy.current = true;
      start.mutate(v);
    },
    unstart: (b: PanelBooking) => unstart.mutate(b),
    unend: (b: PanelBooking) => unend.mutate(b),
    pending: start.isPending || unstart.isPending || end.isPending || unend.isPending,
  };
}
