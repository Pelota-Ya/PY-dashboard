import { MessageCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui-pasto';
import { playerWhatsappUrl } from '@/lib/whatsapp';

/** Después de cambiar un turno fijo o una de sus fechas: avisarle al cliente por WhatsApp, con el mensaje ya escrito. */
export function NotifyChange({
  title,
  customer,
  message,
  clubSlug,
  onDone,
}: {
  title: string;
  customer: { name: string; phone: string };
  message: string;
  clubSlug: string | undefined;
  onDone: () => void;
}) {
  const href = playerWhatsappUrl(customer.phone, message, clubSlug);
  return (
    <div role="status" className="rounded-[var(--radius)] border border-primary/30 bg-secondary p-3.5">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">
        Avisale a {customer.name.trim().split(/\s+/)[0]}: todavía no sabe del cambio.
      </p>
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
