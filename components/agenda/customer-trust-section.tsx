'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  untrust: 'Ya no es de confianza: reserva con los topes normales',
  reset: 'Listo: vuelve a reservar con los topes normales',
};

const strikesText = (n: number) => (n === 1 ? '1 faltazo en 90 días' : `${n} faltazos en 90 días`);

/** Faltazos en 90 días que bloquean para la web (STRIKES_TO_BLOCK de la API). */
const STRIKES_TO_BLOCK = 2;

/**
 * Nivel de confianza del cliente y acciones del club. Bloquear lo puede hacer cualquier encargado;
 * marcar o quitar la confianza y desbloquear, solo el dueño (la API lo vuelve a chequear).
 * Quitar la confianza conserva los faltazos; desbloquear los borra.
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
  const [confirming, setConfirming] = useState<'block' | 'untrust' | null>(null);
  // Tras cada acción aparece otro botón en el mismo lugar: una pausa evita que un doble toque lo active.
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => setCooling(false), 700);
    return () => clearTimeout(t);
  }, [cooling]);
  const act = useMutation({
    mutationFn: (a: TrustAction) => customersService.trust(clubId, c.id, a),
    onSuccess: (res, a) => {
      for (const key of ['agenda', 'customers', 'customer']) void qc.invalidateQueries({ queryKey: [key, clubId] });
      toast.success(
        a === 'untrust' && res.tier === 'blocked' ? 'Ya no es de confianza: quedó bloqueado para la web' : DONE[a],
      );
      setConfirming(null);
      setCooling(true);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const owner = role === 'owner';
  const busy = act.isPending || cooling;
  const untrustBlocks = (c.strikes ?? 0) >= STRIKES_TO_BLOCK;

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

      {confirming ? (
        <div className="mt-3">
          <p className="text-sm">
            {confirming === 'block'
              ? `${c.name} no va a poder reservar más por la web (sí llamándote).`
              : // plural-ok: esta confirmación solo aparece con STRIKES_TO_BLOCK (2) o más faltazos
                `¿Le quitás la confianza? Con ${c.strikes} faltazos queda bloqueado para la web (sí puede reservar llamándote).`}{' '}
            Los turnos que ya tiene no se cancelan.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button size="md" variant="danger" disabled={busy} onClick={() => act.mutate(confirming)}>
              {confirming === 'block' ? 'Sí, bloquear' : 'Sí, quitar'}
            </Button>
            <Button size="md" variant="ghost" onClick={() => setConfirming(null)}>
              No, volver
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {c.tier === 'blocked' ? (
            owner && (
              <Button size="md" variant="ghost" disabled={busy} onClick={() => act.mutate('reset')}>
                Desbloquear
              </Button>
            )
          ) : (
            <>
              <Button size="md" variant="ghost" disabled={busy} onClick={() => setConfirming('block')}>
                Bloquear para la web
              </Button>
              {owner &&
                (c.tier === 'trusted' ? (
                  <Button
                    size="md"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => (untrustBlocks ? setConfirming('untrust') : act.mutate('untrust'))}
                  >
                    Quitar confianza
                  </Button>
                ) : (
                  <Button size="md" variant="ghost" disabled={busy} onClick={() => act.mutate('trust')}>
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
