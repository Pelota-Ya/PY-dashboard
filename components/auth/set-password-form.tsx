'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { MIN_PASSWORD, newPasswordSchema, type NewPasswordForm } from '@/lib/schemas/password';
import type { Me } from '@/lib/types/panel';

const input =
  'h-[52px] w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 pr-12 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-[invalid=true]:border-destructive';

interface Props {
  onSave: (password: string) => Promise<Me>;
  onDone: (me: Me) => void;
  /** El link dejó de servir mientras la pantalla estaba abierta (lo usó otro, venció). */
  onInvalid: () => void;
}

/** Contraseña nueva dos veces. La API repite las mismas reglas. */
export function SetPasswordForm({ onSave, onDone, onInvalid }: Props) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    mode: 'onTouched',
    defaultValues: { password: '', repeat: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async ({ password }) => {
    setError(null);
    try {
      onDone(await onSave(password));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'LINK_INVALID') return onInvalid();
      setError(e instanceof ApiError ? e.message : 'No pudimos guardarla. Probá de nuevo.');
    }
  });

  // Al corregir la primera, se borra el "No coinciden" que ya estaba; sin marcar "Repetila" antes de que la toquen.
  const recheckRepeat = () => {
    if (form.getFieldState('repeat').error) void form.trigger('repeat');
  };

  const field = (name: 'password' | 'repeat', label: string, hint?: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      <span className="relative">
        <input
          id={name}
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          aria-invalid={!!errors[name]}
          aria-describedby={`${name}-help`}
          className={input}
          {...form.register(name, name === 'password' ? { onChange: recheckRepeat } : undefined)}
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
      <p id={`${name}-help`} className={`text-sm ${errors[name] ? 'text-destructive' : 'text-muted-foreground'}`}>
        {errors[name]?.message ?? hint}
      </p>
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {field('password', 'Contraseña nueva', `Al menos ${MIN_PASSWORD} caracteres.`)}
      {field('repeat', 'Repetila')}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Guardando…' : 'Guardar y entrar'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">Es solo tuya: nadie de Pelota Ya la va a conocer.</p>
    </form>
  );
}
