'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { SupportLink } from '@/components/support-link';
import { Button } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { safeNext } from '@/lib/safe-next';
import { authService } from '@/lib/services/panel.service';

function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await authService.login(email, password);
      const first = me.clubs[0];
      router.replace(next ?? (first ? `/${first.id}/hoy` : '/'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos entrar. Probá de nuevo.');
      setBusy(false);
    }
  }

  const input =
    'h-[52px] w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15';

  return (
    <main className="min-h-dvh">
      <header className="relative overflow-hidden bg-primary px-6 pt-[max(2.5rem,env(safe-area-inset-top))] pb-10 text-primary-foreground">
        <span aria-hidden className="absolute -top-10 -right-16 size-64 rounded-full border-2 border-white/20" />
        <p className="relative font-[family-name:var(--font-display)] text-2xl font-extrabold">Cancha Ya · Panel</p>
        <h1 className="relative mt-6 text-[40px] leading-none font-bold">Hola de nuevo</h1>
        <p className="relative mt-1.5 opacity-90">Entrá para ver la agenda de hoy.</p>
      </header>
      <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-4 px-6 pt-8">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Email</span>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
        <Button type="submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          ¿Te olvidaste la contraseña?{' '}
          <SupportLink message="Hola, me olvidé la contraseña del panel de Cancha Ya.">Escribinos</SupportLink> y te la
          reseteamos.
        </p>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
