'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, UserCheck, UserX, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui-pasto';
import { useReveal } from '@/hooks/use-reveal';
import { bookingsService } from '@/lib/services/panel.service';
import type { PanelBooking } from '@/lib/types/panel';

/** Igual que la API: "no vino" se puede marcar desde que empieza el turno y hasta 7 días después. */
const NO_SHOW_MAX_AGE_MS = 7 * 24 * 3600_000;

export type OutcomeAction = 'approve' | 'reject' | 'noShow' | 'attended';
type Action = OutcomeAction;
const DONE: Record<Action, string> = {
  approve: 'Reserva aprobada',
  reject: 'Reserva rechazada: el horario quedó libre',
  noShow: 'Marcado "no vino"',
  attended: 'Listo, cuenta como que vino',
};

/** Aprobar / rechazar una pendiente, y "no vino" / "sí vino" después del turno. */
export function BookingOutcomeActions({
  clubId,
  booking: b,
  onDone,
  now = new Date(),
}: {
  clubId: string;
  booking: PanelBooking;
  /** Con la acción que se hizo: después de rechazar, el detalle ofrece avisarle al jugador. */
  onDone: (action: OutcomeAction) => void;
  now?: Date;
}) {
  const qc = useQueryClient();
  const [confirmNoShow, setConfirmNoShow] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const rejectBox = useReveal(confirmReject);
  const noShowBox = useReveal(confirmNoShow);
  // El botón se deshabilita recién en el próximo render: un doble toque rápido alcanza a mandar dos pedidos.
  const busy = useRef(false);
  const run = useMutation({
    mutationFn: (a: Action) => bookingsService[a](clubId, b.id),
    onSettled: () => {
      busy.current = false;
    },
    onSuccess: (_, a) => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
      void qc.invalidateQueries({ queryKey: ['alerts', clubId] });
      toast.success(DONE[a]);
      onDone(a);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const act = (a: Action) => {
    if (busy.current) return;
    busy.current = true;
    run.mutate(a);
  };

  if (b.kind !== 'booking' || !b.customer) return null;
  const started = new Date(b.startsAt) <= now;
  const recent = now.getTime() - new Date(b.startsAt).getTime() <= NO_SHOW_MAX_AGE_MS;

  if (b.status === 'pending_approval') {
    return (
      <div className="mt-5 rounded-[var(--radius)] border border-warning bg-warning-soft p-3.5">
        <p className="font-semibold">Reserva de un número nuevo: ¿la aprobás?</p>
        <p className="text-sm text-muted-foreground">
          Mientras tanto el horario queda guardado. Si no la aprobás, se cancela sola 2 h antes del turno.
        </p>
        {confirmReject ? (
          <div ref={rejectBox.box} className="mt-3 scroll-mb-6 border-t border-warning/40 pt-3">
            <p className="font-semibold">¿Rechazar la reserva de {b.customer.name}?</p>
            <p className="text-sm text-muted-foreground">El horario queda libre y el jugador lo ve en su link.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="md" variant="danger" disabled={run.isPending} onClick={() => act('reject')}>
                Sí, rechazar
              </Button>
              <Button ref={rejectBox.safe} size="md" variant="ghost" onClick={() => setConfirmReject(false)}>
                No, volver
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="md" disabled={run.isPending} onClick={() => act('approve')}>
              <Check aria-hidden /> Aprobar
            </Button>
            <Button size="md" variant="danger" disabled={run.isPending} onClick={() => setConfirmReject(true)}>
              <X aria-hidden /> Rechazar
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (b.status === 'no_show') {
    return (
      <Button variant="ghost" className="mt-5" disabled={run.isPending} onClick={() => act('attended')}>
        <UserCheck aria-hidden /> Me equivoqué: sí vino
      </Button>
    );
  }

  // "Empezó" cuenta como "vino": para marcar "no vino" primero se saca el contador.
  if ((b.status === 'confirmed' || b.status === 'completed') && started && recent && !b.startedAt) {
    return confirmNoShow ? (
      <div ref={noShowBox.box} className="mt-5 scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3.5">
        <p className="font-semibold">¿{b.customer.name} no se presentó?</p>
        <p className="text-sm text-muted-foreground">
          Suma un faltazo a ese número: con 2 en 90 días no puede reservar más por la web.
          {b.nameMismatch && ` Ojo: reservó como «${b.submittedName}», puede ser otra persona usando ese número.`}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="md" variant="danger" disabled={run.isPending} onClick={() => act('noShow')}>
            Sí, no vino
          </Button>
          <Button ref={noShowBox.safe} size="md" variant="ghost" onClick={() => setConfirmNoShow(false)}>
            No, volver
          </Button>
        </div>
      </div>
    ) : (
      <Button variant="ghost" className="mt-5" onClick={() => setConfirmNoShow(true)}>
        <UserX aria-hidden /> No vino
      </Button>
    );
  }
  return null;
}
