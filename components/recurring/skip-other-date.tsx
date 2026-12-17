'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button, inputClass } from '@/components/ui-pasto';
import { formatDayShort } from '@/lib/format';
import { otherSkippableDates } from '@/lib/recurring';
import { recurringService } from '@/lib/services/panel.service';
import type { RecurringBooking } from '@/lib/types/panel';

/**
 * Saltear una fecha más lejana que las de la tarjeta ("en marzo se van de vacaciones"). Después aparece en la tarjeta
 * como salteada, con "Volver a agendar".
 */
export function SkipOtherDate({ clubId, rule, today }: { clubId: string; rule: RecurringBooking; today: string }) {
  const qc = useQueryClient();
  const id = useId();
  const [open, setOpen] = useState(false);
  const dates = otherSkippableDates(rule, today);
  const [date, setDate] = useState('');
  const skip = useMutation({
    mutationFn: (d: string) => recurringService.skip(clubId, rule.id, d),
    onSuccess: (_, d) => {
      void qc.invalidateQueries({ queryKey: ['recurring', clubId] });
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      void qc.invalidateQueries({ queryKey: ['notifications', clubId] });
      toast.success(`Salteado el ${formatDayShort(d)}`);
      setDate('');
      setOpen(false);
    },
  });

  if (dates.length === 0) return null;
  if (!open)
    return (
      <Button size="md" variant="ghost" className="mt-3 w-full" onClick={() => setOpen(true)}>
        Saltear una fecha más adelante
      </Button>
    );

  return (
    <div className="mt-3 flex flex-col gap-2 rounded-[var(--radius)] border p-3">
      <label htmlFor={id} className="text-sm font-semibold">
        ¿Qué fecha no vienen?
      </label>
      <select
        id={id}
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className={inputClass}
        aria-describedby={skip.error ? `${id}-error` : undefined}
      >
        <option value="">Elegí una fecha</option>
        {dates.map((d) => (
          <option key={d} value={d}>
            {formatDayShort(d)}
          </option>
        ))}
      </select>
      {skip.error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-destructive">
          {skip.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="md" disabled={!date || skip.isPending} onClick={() => skip.mutate(date)}>
          {skip.isPending ? 'Un momento…' : 'Saltear'}
          {date && <span className="sr-only"> el {formatDayShort(date)}</span>}
        </Button>
        <Button
          size="md"
          variant="ghost"
          onClick={() => {
            skip.reset();
            setOpen(false);
          }}
        >
          Cancelar
        </Button>
      </div>
    </div>
  );
}
