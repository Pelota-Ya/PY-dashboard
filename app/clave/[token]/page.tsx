'use client';

import Image from 'next/image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { SetPasswordForm } from '@/components/auth/set-password-form';
import { SupportLink } from '@/components/support-link';
import { Button, ButtonLink } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { authService } from '@/lib/services/panel.service';
import type { Me } from '@/lib/types/panel';

/** Link que le mandamos al dueño por WhatsApp para que elija su contraseña: vence a los 3 días y sirve una vez. */
export default function SetPasswordPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [usedUp, setUsedUp] = useState(false);
  const link = useQuery({ queryKey: ['password-link', token], queryFn: () => authService.passwordLink(token) });

  const invalid = usedUp || (link.error instanceof ApiError && link.error.code === 'LINK_INVALID');

  function done(me: Me) {
    // Otra sesión que estuviera abierta en este teléfono ya no vale: que nada viejo quede en caché.
    queryClient.clear();
    queryClient.setQueryData(['me'], me);
    const first = me.clubs[0];
    router.replace(first ? `/${first.id}/hoy` : '/');
  }

  if (invalid) {
    return (
      <Screen title="Este link ya no sirve" lead="Vence a los 3 días y sirve una sola vez.">
        <p className="text-base">
          <SupportLink message="Hola, el link para elegir la contraseña del panel de Pelota Ya ya no me sirve.">
            Pedinos uno nuevo
          </SupportLink>{' '}
          por WhatsApp. Si ya elegiste tu contraseña, entrá con ella.
        </p>
        <ButtonLink href="/login" variant="ghost">
          Ir a entrar
        </ButtonLink>
      </Screen>
    );
  }

  if (link.isError) {
    return (
      <Screen title="No pudimos abrir el link" lead={link.error.message}>
        <Button onClick={() => link.refetch()} disabled={link.isFetching}>
          {link.isFetching ? 'Probando…' : 'Probar de nuevo'}
        </Button>
      </Screen>
    );
  }

  if (!link.data) {
    return (
      <Screen title="Un momento…" lead="Estamos abriendo tu link.">
        <div aria-hidden className="flex flex-col gap-4">
          <div className="h-[52px] animate-pulse rounded-[var(--radius)] bg-muted motion-reduce:animate-none" />
          <div className="h-[52px] animate-pulse rounded-[var(--radius)] bg-muted motion-reduce:animate-none" />
        </div>
      </Screen>
    );
  }

  const { name, clubName } = link.data;
  return (
    <Screen
      title={`Hola, ${name.split(' ')[0]}`}
      lead={`Elegí tu contraseña para entrar al panel${clubName ? ` de ${clubName}` : ''}.`}
    >
      <SetPasswordForm
        onSave={(password) => authService.setPassword(token, password)}
        onDone={done}
        onInvalid={() => setUsedUp(true)}
      />
    </Screen>
  );
}

/** Mismo encabezado que el login del panel. */
function Screen({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh">
      <header className="relative overflow-hidden bg-primary px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-10 text-primary-foreground dark:bg-secondary dark:text-foreground">
        <span aria-hidden className="absolute -top-10 -right-16 size-64 rounded-full border-2 border-white/20" />
        <p className="relative flex items-center gap-2.5 font-[family-name:var(--font-display)] text-lg font-bold">
          <Image
            src="/brand/logo-oscuro.svg"
            alt="Pelota Ya"
            width={906}
            height={209}
            priority
            unoptimized
            className="h-7 w-auto"
          />
          <span>Panel</span>
        </p>
        <h1 className="relative mt-6 text-[40px] leading-none font-bold break-words">{title}</h1>
        <p className="relative mt-1.5 opacity-90">{lead}</p>
      </header>
      <section className="mx-auto flex max-w-md flex-col gap-4 px-6 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {children}
      </section>
    </main>
  );
}
