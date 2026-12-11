'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui-pasto';
import { customersService } from '@/lib/services/panel.service';
import type { ClubRole, CustomerTier, TrustAction } from '@/lib/types/panel';

export const TIER_LABEL: Record<CustomerTier, string> = {
  new: 'Cliente nuevo',
  known: 'Cliente conocido',
  trusted: 'De confianza',
  blocked: 'Bloqueado para la web',
};

const DONE: Record<TrustAction, string> = {
  trust: 'Marcado de confianza: reserva por la web sin tope',
  block: 'Bloqueado: ya no puede reservar por la web',
  reset: 'Listo: vuelve a reservar con los topes normales',
};

const strikesText = (n: number) => (n === 1 ? '1 faltazo en 90 días' : `${n} faltazos en 90 días`);

/**
 * Nivel de confianza del cliente y acciones del club. Bloquear lo puede hacer cualquier encargado;
 * marcar de confianza o desbloquear, solo el dueño (la API lo vuelve a chequear).
 */
export function CustomerTrustSection({
  clubId,
  customer: c,
  submittedName,
  role,
}: {
  clubId: string;
  customer: { id: string; name: string; tier: CustomerTier; strikes: number | null };
  /** Nombre con el que reservó por la web, si no coincide con el que tiene el club para ese número. */
  submittedName?: string | null;
  role: ClubRole | null;
}) {
  const qc = useQueryClient();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const act = useMutation({
    mutationFn: (a: TrustAction) => customersService.trust(clubId, c.id, a),
    onSuccess: (_, a) => {
      for (const key of ['agenda', 'customers', 'customer']) void qc.invalidateQueries({ queryKey: [key, clubId] });
      toast.success(DONE[a]);
      setConfirmBlock(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const owner = role === 'owner';

  return (
    <section className="mt-5 rounded-[var(--radius)] border p-3.5" aria-label="Confianza del cliente">
      <p className="font-semibold">
        {TIER_LABEL[c.tier]}
        {c.strikes ? <span className="font-normal text-muted-foreground"> · {strikesText(c.strikes)}</span> : null}
      </p>
      {submittedName && (
        <p className="mt-1.5 flex gap-1.5 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Reservó como <b>«{submittedName}»</b>, pero ese número lo tenés como <b>«{c.name}»</b>. Puede ser otra
            persona usando ese teléfono.
          </span>
        </p>
      )}

      {confirmBlock ? (
        <div className="mt-3">
          <p className="text-sm">
            {c.name} no va a poder reservar más por la web (sí llamándote). Los turnos que ya tiene no se cancelan.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="md" variant="danger" disabled={act.isPending} onClick={() => act.mutate('block')}>
              Sí, bloquear
            </Button>
            <Button size="md" variant="ghost" onClick={() => setConfirmBlock(false)}>
              No, volver
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {c.tier === 'blocked' ? (
            owner && (
              <Button size="md" variant="ghost" disabled={act.isPending} onClick={() => act.mutate('reset')}>
                Desbloquear
              </Button>
            )
          ) : (
            <>
              <Button size="md" variant="ghost" onClick={() => setConfirmBlock(true)}>
                Bloquear para la web
              </Button>
              {owner &&
                (c.tier === 'trusted' ? (
                  <Button size="md" variant="ghost" disabled={act.isPending} onClick={() => act.mutate('reset')}>
                    Quitar confianza
                  </Button>
                ) : (
                  <Button size="md" variant="ghost" disabled={act.isPending} onClick={() => act.mutate('trust')}>
                    Marcar de confianza
                  </Button>
                ))}
            </>
          )}
        </div>
      )}
      {c.tier === 'blocked' && !owner && (
        <p className="mt-2 text-[13px] text-muted-foreground">Para desbloquearlo, pedíselo al dueño del club.</p>
      )}
    </section>
  );
}
