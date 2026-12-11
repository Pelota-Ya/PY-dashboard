'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Button, Card } from '@/components/ui-pasto';
import { ApiError } from '@/lib/api-client';
import { webBookingsSchema, type WebBookingsForm } from '@/lib/schemas/web-bookings';
import { clubService } from '@/lib/services/panel.service';
import type { ClubRole, WebBookingSettings } from '@/lib/types/panel';
import { inputRule } from '@/lib/input-rules';

const field =
  'h-12 w-20 rounded-[var(--radius)] border-[1.5px] bg-card px-3 text-center text-base tabular-nums outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-[invalid=true]:border-destructive';

/**
 * Freno al acaparamiento de turnos. El dueño lo ajusta; el encargado lo ve en modo lectura
 * (la API rechaza el cambio si no es el dueño).
 */
export function WebBookingsSettings({
  clubId,
  settings,
  role,
}: {
  clubId: string;
  settings: WebBookingSettings;
  role: ClubRole | null;
}) {
  if (role !== 'owner') return <ReadOnly s={settings} />;
  return <Editor clubId={clubId} settings={settings} />;
}

function ReadOnly({ s }: { s: WebBookingSettings }) {
  return (
    <Card className="p-4 text-sm">
      <ul className="flex flex-col gap-1.5">
        <li>
          {s.playersChooseCourt
            ? 'Los jugadores eligen la cancha.'
            : 'La cancha la asigna el sistema: los jugadores eligen deporte y horario.'}
        </li>
        <li>
          Números nuevos: hasta{' '}
          {s.maxActiveNew === 1 ? '1 reserva web activa' : `${s.maxActiveNew} reservas web activas`}.
        </li>
        <li>Clientes conocidos: hasta {s.maxActiveKnown}.</li>
        <li>
          {s.requireApprovalForNew
            ? 'Las reservas de números nuevos se aprueban a mano.'
            : 'Las reservas web se confirman solas.'}
        </li>
        <li>
          {/* plural-ok: la alerta pide 2 reservas o más y 5 minutos o más */}
          Aviso si entran {s.burstThreshold} reservas de números nuevos en {s.burstWindowMinutes} minutos.
        </li>
      </ul>
      <p className="mt-2 text-[13px] text-muted-foreground">Solo el dueño del club puede cambiarlo.</p>
    </Card>
  );
}

function Editor({ clubId, settings }: { clubId: string; settings: WebBookingSettings }) {
  const qc = useQueryClient();
  const form = useForm<WebBookingsForm, unknown, z.output<typeof webBookingsSchema>>({
    mode: 'onTouched',
    resolver: zodResolver(webBookingsSchema),
    defaultValues: settings,
  });
  const { register, handleSubmit, formState, reset, setError } = form;
  const save = useMutation({
    mutationFn: (v: WebBookingSettings) => clubService.updateWebBookings(clubId, v),
    onSuccess: (saved) => {
      reset(saved);
      void qc.invalidateQueries({ queryKey: ['club', clubId] });
      toast.success('Ajustes guardados');
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.code === 'BAD_LIMITS') setError('maxActiveNew', { message: e.message });
      else toast.error(e.message);
    },
  });
  const described = (name: keyof WebBookingsForm) =>
    formState.errors[name] ? { 'aria-invalid': true, 'aria-describedby': `${name}-error` } : {};
  const err = (name: keyof WebBookingsForm) =>
    formState.errors[name] ? (
      <p id={`${name}-error`} role="alert" className="text-[13px] text-destructive">
        {formState.errors[name]?.message}
      </p>
    ) : null;

  return (
    <Card className="p-4">
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-4" noValidate>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-[var(--primary)]" {...register('playersChooseCourt')} />
          <span>
            Que los jugadores elijan la cancha
            <span className="block text-[13px] text-muted-foreground">
              Si no, reservan deporte y horario, y el sistema los pone en la primera cancha libre. Vos ves la cancha en
              la agenda; ellos no.
            </span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-semibold">Reservas activas por la web, por número</legend>
          <label className="flex items-center justify-between gap-3">
            <span>
              Número nuevo
              <span className="block text-[13px] text-muted-foreground">Nunca jugó en el club</span>
            </span>
            <input
              {...inputRule('entero', 2)}
              className={field}
              {...register('maxActiveNew')}
              {...described('maxActiveNew')}
            />
          </label>
          {err('maxActiveNew')}
          <label className="flex items-center justify-between gap-3">
            <span>
              Cliente conocido
              <span className="block text-[13px] text-muted-foreground">Ya jugó y no faltó después</span>
            </span>
            <input
              {...inputRule('entero', 2)}
              className={field}
              {...register('maxActiveKnown')}
              {...described('maxActiveKnown')}
            />
          </label>
          {err('maxActiveKnown')}
          <p className="text-[13px] text-muted-foreground">
            Los clientes de confianza no tienen tope. Con 2 &ldquo;no vino&rdquo; en 90 días, el número queda bloqueado
            para la web.
          </p>
        </fieldset>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-[var(--primary)]"
            {...register('requireApprovalForNew')}
          />
          <span>
            Aprobar a mano las reservas de números nuevos
            <span className="block text-[13px] text-muted-foreground">
              Guardan el horario hasta que las apruebes. Si no las aprobás, se cancelan solas 2 h antes del turno.
            </span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">Aviso de reservas sospechosas</legend>
          <div className="flex flex-wrap items-center gap-2">
            <span>Avisame si entran</span>
            <input
              {...inputRule('entero', 2)}
              aria-label="Cantidad de reservas de números nuevos"
              className={field}
              {...register('burstThreshold')}
              {...described('burstThreshold')}
            />
            <span>reservas de números nuevos en</span>
            <input
              {...inputRule('entero', 3)}
              aria-label="En cuántos minutos"
              className={field}
              {...register('burstWindowMinutes')}
              {...described('burstWindowMinutes')}
            />
            <span>minutos.</span>
          </div>
          {err('burstThreshold')}
          {err('burstWindowMinutes')}
        </fieldset>

        <Button type="submit" disabled={save.isPending || !formState.isDirty}>
          {save.isPending ? 'Guardando…' : 'Guardar ajustes'}
        </Button>
      </form>
    </Card>
  );
}
