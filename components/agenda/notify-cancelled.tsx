import { MessageCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui-pasto';
import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { PanelBooking } from '@/lib/types/panel';
import { cancelNotice, playerWhatsappUrl } from '@/lib/whatsapp';

/**
 * Después de que el club cancela o rechaza un turno: si nadie le avisa, el jugador se presenta igual.
 * Abre el WhatsApp del encargado con el mensaje ya escrito (no tiene costo y lo puede editar antes de enviar).
 */
export function NotifyCancelled({
  kind,
  booking: b,
  clubName,
  clubSlug,
  courtName,
  timezone,
  onDone,
}: {
  kind: 'cancelled' | 'rejected';
  booking: PanelBooking;
  clubName: string;
  clubSlug: string | undefined;
  courtName: string;
  timezone: string;
  onDone: () => void;
}) {
  if (!b.customer) return null;
  const firstName = b.customer.name.trim().split(/\s+/)[0];
  const href = playerWhatsappUrl(
    b.customer.phone,
    cancelNotice(kind, {
      customerName: b.customer.name,
      clubName,
      day: formatDayShort(localDate(b.startsAt, timezone)),
      time: formatTime(b.startsAt, timezone),
      courtName,
    }),
    clubSlug,
  );
  return (
    <div role="status" className="mt-5 rounded-[var(--radius)] border border-primary/30 bg-secondary p-3.5">
      <p className="font-semibold">{kind === 'cancelled' ? 'Turno cancelado' : 'Reserva rechazada'}</p>
      <p className="text-sm text-muted-foreground">Avisale a {firstName} para que no se presente.</p>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'md' })}>
            <MessageCircle aria-hidden /> Avisarle por WhatsApp
          </a>
        )}
        <Button size="md" variant="ghost" onClick={onDone} className={href ? undefined : 'col-span-2'}>
          Listo
        </Button>
      </div>
    </div>
  );
}
