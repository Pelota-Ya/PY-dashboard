import { SUPPORT_WHATSAPP, supportWhatsAppUrl } from '@/lib/support';

// py-3 -my-3: área táctil de 44 px sin agrandar el renglón del párrafo.
/** "Escribinos" como link al WhatsApp del equipo, con el mensaje ya escrito. Sin número configurado, texto plano. */
export function SupportLink({ message, children }: { message: string; children: React.ReactNode }) {
  const href = supportWhatsAppUrl(SUPPORT_WHATSAPP, message);
  if (!href) return <>{children}</>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="-my-3 inline-block py-3 font-bold text-primary underline underline-offset-2"
    >
      {children}
    </a>
  );
}
