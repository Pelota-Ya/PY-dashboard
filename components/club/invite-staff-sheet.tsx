'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { StaffLink } from '@/components/club/staff-link';
import { Sheet } from '@/components/sheet';
import { Button, inputClass } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { inputRule } from '@/lib/input-rules';
import { type StaffForm, staffSchema, toStaffInput } from '@/lib/schemas/staff';
import { membersService } from '@/lib/services/panel.service';

const errorText = 'text-[13px] text-destructive';
const FIELD_ERRORS: Record<string, 'email' | 'phone'> = {
  EMAIL_TAKEN: 'email',
  ALREADY_MEMBER: 'email',
  BAD_PHONE: 'phone',
};

/** Sumar un encargado: nombre, email y celular; al guardar muestra el link para que elija su contraseña. */
export function InviteStaffSheet({
  clubId,
  clubName,
  onClose,
}: {
  clubId: string;
  clubName: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { register, handleSubmit, setError, formState } = useForm<StaffForm>({
    mode: 'onTouched',
    resolver: zodResolver(staffSchema),
    defaultValues: { name: '', email: '', phone: '' },
  });
  // Leído en el render: react-hook-form solo calcula isDirty si alguien lo lee mientras renderiza.
  const { isDirty } = formState;
  // Un doble toque creaba la cuenta y el segundo POST daba ALREADY_MEMBER: `disabled` llega tarde, el ref no.
  const sent = useRef(false);
  const invite = useMutation({
    mutationFn: (v: StaffForm) => membersService.invite(clubId, toStaffInput(staffSchema.parse(v))),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['members', clubId] }),
    onError: (e) => {
      sent.current = false;
      const field = e instanceof ApiError ? FIELD_ERRORS[e.code] : undefined;
      if (field) setError(field, { message: e.message }, { shouldFocus: true });
    },
  });
  const apiError = invite.error instanceof ApiError && FIELD_ERRORS[invite.error.code] ? null : invite.error;
  const close = () => {
    if (!invite.data && isDirty && !window.confirm('Tenés datos sin guardar. ¿Salir igual?')) return;
    onClose();
  };

  if (invite.data) {
    return (
      <Sheet title="Encargado sumado" onClose={onClose}>
        <StaffLink member={invite.data.member} link={invite.data.link} clubName={clubName} onDone={onClose} />
      </Sheet>
    );
  }

  const err = (name: keyof StaffForm) =>
    formState.errors[name] ? <span className={errorText}>{String(formState.errors[name]?.message)}</span> : null;
  // El error está dentro del <label>: ya forma parte del nombre del campo.
  const invalid = (name: keyof StaffForm) => ({ 'aria-invalid': !!formState.errors[name] });

  return (
    <Sheet title="Sumar encargado" onClose={close}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((v) => {
          if (sent.current) return;
          sent.current = true;
          invite.mutate(v);
        })}
      >
        <p className="text-sm text-muted-foreground">
          Maneja la agenda y los turnos. Las canchas, los precios y los ajustes los cambiás solo vos.
        </p>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Nombre</span>
          <input
            {...register('name')}
            {...inputRule('nombre', 80)}
            autoComplete="off"
            className={inputClass}
            {...invalid('name')}
          />
          {err('name')}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Email</span>
          <input
            {...register('email')}
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            maxLength={200}
            placeholder="nombre@gmail.com"
            className={inputClass}
            {...invalid('email')}
          />
          <span className="text-[13px] text-muted-foreground">Con este email entra al panel.</span>
          {err('email')}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">
            Celular <span className="font-normal text-muted-foreground">(opcional)</span>
          </span>
          <input
            {...register('phone')}
            {...inputRule('telefono', 20)}
            placeholder="11 2345-6789"
            className={inputClass}
            {...invalid('phone')}
          />
          <span className="text-[13px] text-muted-foreground">Para mandarle el link por WhatsApp.</span>
          {err('phone')}
        </label>
        {apiError && (
          <p role="alert" className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive">
            {apiError.message}
          </p>
        )}
        <Button type="submit" disabled={invite.isPending}>
          {invite.isPending ? 'Sumando…' : 'Sumar encargado'}
        </Button>
      </form>
    </Sheet>
  );
}
