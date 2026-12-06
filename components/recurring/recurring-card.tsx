'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Phone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmBox } from '@/components/recurring/confirm-box';
import { UpcomingDates } from '@/components/recurring/upcoming-dates';
import { Button, Card, inputClass } from '@/components/ui-pasto';
import { formatDayShort, formatPhone, formatPrice } from '@/lib/format';
import { timeRange } from '@/lib/recurring';
import { recurringService } from '@/lib/services/panel.service';
import type { RecurringBooking } from '@/lib/types/panel';

/** Un turno fijo: horario, cliente, próximas fechas, saltear una fecha lejana (vacaciones) y dar de baja. */
export function RecurringCard({
  clubId,
  rule: r,
  timezone,
  today,
}: {
  clubId: string;
  rule: RecurringBooking;
  timezone: string;
  today: string;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<'idle' | 'skip' | 'end'>('idle');
  const [skipDate, setSkipDate] = useState('');
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
    void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
  };
  const end = useMutation({
    mutationFn: () => recurringService.end(clubId, r.id),
    onSuccess: ({ cancelledCount: n }) => {
      refresh();
      toast.success(
        n === 0
          ? 'Turno fijo dado de baja'
          : `Turno fijo dado de baja. Se ${n === 1 ? 'canceló 1 fecha' : `cancelaron ${n} fechas`}.`,
      );
    },
    onError: (e) => toast.error(e.message),
  });
  const skip = useMutation({
    mutationFn: (date: string) => recurringService.skip(clubId, r.id, date),
    onSuccess: (_, date) => {
      refresh();
      setMode('idle');
      setSkipDate('');
      toast.success(`Salteado el ${formatDayShort(date)}`);
    },
  });
  const title = r.label ?? r.customer.name;
  const booked = r.upcoming.filter((u) => u.status === 'booked').length;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-muted-foreground tabular-nums">
            {timeRange(r)} · {r.courtName}
          </p>
          <h3 className="text-xl font-bold break-words">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {r.label && `${r.customer.name} · `}
            {r.price === null ? 'Precio de la franja' : formatPrice(r.price)}
            {r.endsOn && ` · hasta el ${formatDayShort(r.endsOn)}`}
          </p>
        </div>
        <a
          href={`tel:${r.customer.phone}`}
          className="grid size-11 shrink-0 place-items-center rounded-xl border"
          aria-label={`Llamar a ${r.customer.name} (${formatPhone(r.customer.phone)})`}
        >
          <Phone className="size-5" aria-hidden />
        </a>
      </div>

      <UpcomingDates clubId={clubId} rule={r} timezone={timezone} />

      {mode === 'idle' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="md" variant="ghost" onClick={() => setMode('skip')}>
            Saltear otra fecha
          </Button>
          <Button size="md" variant="ghost" className="text-destructive" onClick={() => setMode('end')}>
            Dar de baja
          </Button>
        </div>
      )}

      {mode === 'skip' && (
        <form
          className="mt-3 flex flex-col gap-2 rounded-[var(--radius)] border p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (skipDate) skip.mutate(skipDate);
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">¿Qué día no vienen?</span>
            <input
              type="date"
              min={today}
              autoFocus
              value={skipDate}
              onChange={(e) => {
                setSkipDate(e.target.value);
                skip.reset();
              }}
              aria-invalid={!!skip.error}
              aria-describedby={skip.error ? `skip-error-${r.id}` : undefined}
              className={inputClass}
            />
          </label>
          {skip.error && (
            <p id={`skip-error-${r.id}`} role="alert" className="text-[13px] text-destructive">
              {skip.error.message}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" type="submit" disabled={!skipDate || skip.isPending}>
              {skip.isPending ? 'Un momento…' : 'Saltear'}
            </Button>
            <Button size="md" variant="ghost" type="button" onClick={() => setMode('idle')}>
              Volver
            </Button>
          </div>
        </form>
      )}

      {mode === 'end' && (
        <ConfirmBox
          title={`¿Dar de baja el turno fijo de ${title}?`}
          detail={
            booked === 0
              ? 'Deja de agendarse. No se borra nada.'
              : `Deja de agendarse y se ${booked === 1 ? 'cancela su próxima fecha' : `cancelan sus ${booked} próximas fechas`}. Avisale al cliente.`
          }
          confirmLabel="Sí, dar de baja"
          pending={end.isPending}
          onConfirm={() => end.mutate()}
          onCancel={() => setMode('idle')}
        />
      )}
    </Card>
  );
}
