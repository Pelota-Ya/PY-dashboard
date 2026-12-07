'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Phone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmBox } from '@/components/recurring/confirm-box';
import { UpcomingDates } from '@/components/recurring/upcoming-dates';
import { Button, Card } from '@/components/ui-pasto';
import { formatDayShort, formatPhone, formatPrice } from '@/lib/format';
import { timeRange } from '@/lib/recurring';
import { recurringService } from '@/lib/services/panel.service';
import type { RecurringBooking } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Un turno fijo: horario, cliente, próximas fechas y dar de baja (las fechas lejanas se saltean desde el Calendario). */
export function RecurringCard({
  clubId,
  rule: r,
  timezone,
  highlighted = false,
}: {
  clubId: string;
  rule: RecurringBooking;
  timezone: string;
  /** Se llegó desde la vista Semana tocando este turno fijo. */
  highlighted?: boolean;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<'idle' | 'end'>('idle');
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
  const title = r.label ?? r.customer.name;
  const booked = r.upcoming.filter((u) => u.status === 'booked').length;

  return (
    <Card id={`turno-fijo-${r.id}`} className={cn('scroll-mt-6 p-4', highlighted && 'ring-2 ring-primary')}>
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
        <Button size="md" variant="ghost" className="mt-3 w-full text-destructive" onClick={() => setMode('end')}>
          Dar de baja
        </Button>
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
