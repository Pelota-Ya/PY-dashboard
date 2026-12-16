import { AlertTriangle, CalendarCheck, CalendarX, Check, Pencil } from 'lucide-react';
import { formatDayShort, formatTime } from '@/lib/format';
import type { PreviewDate, RecurringPreview } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Cada estado con ícono y texto (no solo color). */
const STATUS: Record<PreviewDate['status'], { icon: typeof Check; text: string; className: string }> = {
  free: { icon: Check, text: 'libre', className: 'text-primary' },
  unchanged: { icon: CalendarCheck, text: 'queda como está', className: 'text-muted-foreground' },
  moved: { icon: Pencil, text: 'ya la habías cambiado, queda como está', className: 'text-muted-foreground' },
  skipped: { icon: CalendarX, text: 'salteada, sigue salteada', className: 'text-muted-foreground' },
  cancelled: { icon: CalendarX, text: 'se cancela: ya no le toca', className: 'text-destructive' },
  clash: { icon: AlertTriangle, text: 'ocupada', className: 'text-destructive' },
};

/** Cómo quedan las próximas fechas con el cambio, antes de guardar. Si no se puede, lo dice la línea del botón. */
export function EditPreview({
  preview,
  loading,
  error,
  timezone,
}: {
  preview: RecurringPreview | undefined;
  loading: boolean;
  error: Error | null;
  timezone: string;
}) {
  if (error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {error.message}
      </p>
    );
  if (!preview)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Buscando si está libre…
      </p>
    );
  return (
    <section aria-label="Próximas fechas con el cambio" aria-busy={loading}>
      {preview.dates.length > 0 && (
        <>
          <h3 className="text-sm font-semibold">Próximas fechas con el cambio</h3>
          <ul className={cn('mt-1.5 flex flex-col divide-y border-y', loading && 'opacity-60')}>
            {preview.dates.map((d) => {
              const { icon: Icon, text, className } = STATUS[d.status];
              return (
                <li key={d.date} className="flex items-start gap-2 py-2 text-sm">
                  <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden />
                  <span>
                    <b
                      className={cn(
                        'tabular-nums',
                        (d.status === 'skipped' || d.status === 'cancelled') && 'line-through',
                      )}
                    >
                      {formatDayShort(d.date)} · {formatTime(d.startsAt, timezone)}
                    </b>{' '}
                    <span className={className}>{d.clash ? `ocupada por ${d.clash}` : text}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
