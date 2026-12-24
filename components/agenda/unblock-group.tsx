'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { Button, Skeleton } from '@/components/ui-pasto';
import { dayRange } from '@/lib/block-range';
import { blocksService } from '@/lib/services/panel.service';

/**
 * En la confirmación de "Desbloquear" de un bloqueo cargado con "Bloquear varios": quitar todo el grupo de una vez
 * (paró de llover). Los turnos que se cancelaron al bloquear no vuelven.
 */
export function UnblockGroup({ clubId, groupId, onDone }: { clubId: string; groupId: string; onDone: () => void }) {
  const qc = useQueryClient();
  const group = useQuery({
    queryKey: ['block-group', clubId, groupId],
    queryFn: () => blocksService.group(clubId, groupId),
  });
  const sent = useRef(false);
  const remove = useMutation({
    mutationFn: () => blocksService.removeGroup(clubId, groupId),
    onSettled: () => {
      sent.current = false;
    },
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      // Un bloqueo cambia qué fechas de un turno fijo se pueden agendar.
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      // El grupo ya no existe: se saca de la caché en vez de volver a pedirlo (daría 404).
      qc.removeQueries({ queryKey: ['block-group', clubId, groupId] });
      toast.success(r.removed === 1 ? 'Quitaste 1 bloqueo' : `Quitaste ${r.removed} bloqueos`);
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const g = group.data;
  if (group.isPending)
    return (
      <div className="mt-3 border-t pt-3" aria-hidden>
        <Skeleton className="h-11 w-full" />
      </div>
    );
  // Si es el único que queda del grupo, "Sí, desbloquear" ya hace lo mismo. Si no se pudo leer, queda ese.
  if (!g || g.blocks < 2) return null;
  const courts = g.courtIds.length === 1 ? '1 cancha' : `${g.courtIds.length} canchas`;
  return (
    <div className="mt-3 border-t pt-3">
      <Button
        size="md"
        variant="ghost"
        className="w-full text-destructive"
        disabled={remove.isPending}
        onClick={() => {
          if (sent.current) return;
          sent.current = true;
          remove.mutate();
        }}
      >
        {remove.isPending ? 'Quitando…' : 'Quitar todo el bloqueo'}
      </Button>
      <p className="mt-1 text-center text-[13px] text-muted-foreground">
        {/* plural-ok: con menos de 2 bloqueos este componente no se muestra (return null arriba) */}
        {g.blocks} bloqueos · {courts} · {dayRange(g.fromDate, g.toDate)}
      </p>
    </div>
  );
}
