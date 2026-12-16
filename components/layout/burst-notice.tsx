import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui-pasto';
import { formatTime } from '@/lib/format';
import type { ClubAlerts } from '@/lib/types/panel';

/**
 * Arriba de todo en la campana: entraron muchas reservas web de números nuevos en poco tiempo (alguien puede estar
 * llenando las canchas con reservas falsas). No se quita con la X: se va al revisarlas.
 */
export function BurstNotice({
  burst,
  timezone,
  onReview,
}: {
  burst: NonNullable<ClubAlerts['burst']>;
  timezone: string;
  onReview: () => void;
}) {
  return (
    <section aria-label="Urgente" className="border-b bg-destructive/5 p-4 text-sm">
      <p className="flex items-start gap-2 font-bold">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        {/* plural-ok: la alerta salta con 2 o más */}
        Entraron {burst.count} reservas de números nuevos desde las {formatTime(burst.since, timezone)}
      </p>
      <p className="mt-1">
        Puede ser alguien llenando las canchas con reservas falsas. Revisalas y cancelá las que no reconozcas.
      </p>
      <Button size="md" className="mt-3" onClick={onReview}>
        Revisar reservas
      </Button>
    </section>
  );
}
