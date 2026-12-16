'use client';

import Image from 'next/image';
import { Eye, EyeOff } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SupportLink } from '@/components/support-link';
import { Button } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { lastClub, pickClub } from '@/lib/last-club';
import { useHydrated } from '@/hooks/use-hydrated';
import { safeNext } from '@/lib/safe-next';
import { authService } from '@/lib/services/panel.service';

export default function LoginPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const hydrated = useHydrated();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Se lee después de hidratar, como `next`: el HTML del server no depende de la URL.
  const expired = hydrated && new URLSearchParams(window.location.search).get('sesion') === 'vencida';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Campos no controlados: lo que se escribió (o autocompletó) antes de hidratar no se borra al hidratar.
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const me = await authService.login(String(form.get('email')), String(form.get('password')));
      qc.setQueryData(['me'], me);
      // `next` se lee recién acá y no con useSearchParams: así el formulario viene en el HTML y no queda en blanco
      // hasta que carga el JS. '/' es lo que pone el middleware por defecto: se resuelve ya, sin pasar por la entrada.
      const next = safeNext(new URLSearchParams(window.location.search).get('next'));
      const id = pickClub(me.clubs, lastClub());
      router.replace(next && next !== '/' ? next : id ? `/${id}/hoy` : me.clubs.length ? '/clubes' : '/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos entrar. Probá de nuevo.');
      setBusy(false);
    }
  }

  const input =
    'h-[52px] w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15';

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
        <h1 className="relative mt-6 text-[40px] leading-none font-bold">Hola de nuevo</h1>
        <p className="relative mt-1.5 opacity-90">
          {expired ? 'Tu sesión venció. Volvé a entrar.' : 'Entrá para ver la agenda de hoy.'}
        </p>
      </header>
      <form method="post" onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-4 px-6 pt-8">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Email</span>
          <input id="email" type="email" autoComplete="username" required name="email" className={input} />
        </label>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-semibold">
            Contraseña
          </label>
          <span className="relative">
            <input
              id="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              name="password"
              className={`${input} pr-12`}
            />
            <button
              type="button"
              aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => setShow(!show)}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground"
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </span>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy || !hydrated}>
          {busy ? 'Entrando…' : 'Entrar'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          ¿Te olvidaste la contraseña?{' '}
          <SupportLink message="Hola, me olvidé la contraseña del panel de Pelota Ya.">Escribinos</SupportLink> y te la
          reseteamos.
        </p>
      </form>
    </main>
  );
}
