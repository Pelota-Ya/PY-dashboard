'use client';

import { Check, Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { BreakableEmail } from '@/components/breakable-email';
import { buttonVariants, Button, inputClass } from '@/components/ui-pasto';
import type { ClubMember, PasswordLink } from '@/lib/types/panel';
import { staffInviteNotice, whatsappUrl } from '@/lib/whatsapp';

/**
 * El link para que el encargado elija su contraseña. No se guarda en ningún lado: si se cierra sin mandarlo, se genera
 * otro (anula este).
 */
export function StaffLink({
  member,
  link,
  clubName,
  onDone,
}: {
  member: Pick<ClubMember, 'name' | 'email' | 'phone'>;
  link: PasswordLink;
  clubName: string;
  onDone: () => void;
}) {
  const url = `${window.location.origin}/clave/${link.token}`;
  const wa = member.phone ? whatsappUrl(member.phone, staffInviteNotice({ ...member, clubName, link: url })) : null;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sin permiso para el portapapeles: queda el campo para copiarlo a mano.
      document.getElementById('staff-link')?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p>
        Mandale este link a <b>{member.name}</b> para que elija su contraseña. Vence en 3 días y sirve una vez. Después
        entra con{' '}
        <b>
          <BreakableEmail email={member.email} />
        </b>
        .
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Link</span>
        <input id="staff-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className={inputClass} />
      </label>
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className={buttonVariants()}>
          <MessageCircle aria-hidden /> Mandar por WhatsApp
        </a>
      )}
      <Button variant={wa ? 'ghost' : 'primary'} onClick={() => void copy()}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? 'Link copiado' : 'Copiar link'}
      </Button>
      <p aria-live="polite" className="sr-only">
        {copied ? 'Link copiado' : ''}
      </p>
      <Button variant="ghost" onClick={onDone}>
        Listo
      </Button>
    </div>
  );
}
