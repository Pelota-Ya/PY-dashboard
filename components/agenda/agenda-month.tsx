'use client';

import { useQuery } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { LoadError } from '@/components/agenda/load-error';
import { Skeleton } from '@/components/ui-pasto';
import { type MonthCell, monthCells, monthWeeks } from '@/lib/agenda-month';
import { plural } from '@/lib/agenda';
import { monthOf } from '@/lib/recurring-calendar';
import { WEEK } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import { cn } from '@/lib/utils';

/**
 * El mes del club: cuántos turnos y libres tiene cada día. Los números los calcula la API con el mismo criterio que el
 * resumen del Día. Tocar un día lo abre en el Día.
 */
export function AgendaMonth({
  clubId,
  date,
  today,
  enabled,
  onDay,
}: {
  clubId: string;
  date: string;
  today: string;
  /** Espera al club: hasta tenerlo, `today` sale de la zona por defecto. */
  enabled: boolean;
  onDay: (date: string) => void;
}) {
  const month = monthOf(date);
  // Bajo ['agenda', clubId]: crear o cancelar un turno ya la invalida, como al Día.
  const q = useQuery({
    queryKey: ['agenda', clubId, 'mes', month],
    queryFn: () => clubService.agendaMonth(clubId, month),
    enabled,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  if (q.error) {
    return <LoadError message={q.error.message} onRetry={() => q.refetch()} />;
  }

  return (
    <section aria-label="Mes" className="mt-4">
      <p className="text-[13px] text-muted-foreground">
        En cada día, los turnos <span className="sm:hidden">(en negrita)</span> y los horarios libres que quedan
        <span className="sm:hidden"> (en gris)</span>. Tocá un día para verlo entero.
      </p>
      <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-1.5" aria-hidden>
        {WEEK.map((d) => (
          <span key={d.day} className="text-center text-[12px] font-semibold text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
      {!q.data ? (
        <>
          <p role="status" className="sr-only">
            Cargando el mes…
          </p>
          <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: monthWeeks(monthOf(date)) * 7 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg sm:h-24" />
            ))}
          </div>
        </>
      ) : (
        <ol className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
          {monthCells(q.data, today)
            .flat()
            .map((c, i) => (
              <li key={c?.date ?? `vacio-${i}`} className="min-w-0" aria-hidden={c ? undefined : true}>
                {c && <DayCell cell={c} onClick={() => onDay(c.date)} />}
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}

function DayCell({ cell: c, onClick }: { cell: MonthCell; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${c.label}. Ver el día`}
      aria-current={c.isToday ? 'date' : undefined}
      className={cn(
        'flex h-16 w-full flex-col items-start rounded-lg border px-1 py-1 text-left sm:h-24 sm:px-2 sm:py-1.5',
        c.closed ? 'bg-muted' : 'bg-card hover:bg-secondary focus-visible:bg-secondary',
        c.isToday && 'border-2 border-primary',
      )}
    >
      <span
        className={cn(
          'text-[13px] font-semibold tabular-nums',
          c.isPast && 'text-muted-foreground',
          c.isToday && 'text-primary',
        )}
      >
        {c.day}
      </span>
      {c.closed ? (
        <span className="mt-auto flex items-center gap-1 text-[11px] text-muted-foreground">
          {/* En el celular no entra la palabra: el ícono hace que no sea solo el gris. */}
          <Ban className="size-3.5 sm:hidden" aria-hidden />
          <span className="max-sm:hidden">Cerrado</span>
        </span>
      ) : (
        <span className="mt-auto flex w-full flex-col text-[11px] leading-tight sm:text-[12px]">
          {/* En el celular: turnos en negrita y libres en gris (la palabra no entra en 320 px). En la compu, enteras. */}
          <b className="text-[15px] tabular-nums sm:text-[12px]">
            {c.bookings}
            <span className="max-sm:hidden"> {plural(c.bookings, 'turno', 'turnos')}</span>
          </b>
          {c.free !== null && (
            <span className="truncate text-muted-foreground tabular-nums">
              {c.free}
              <span className="max-sm:hidden"> {plural(c.free, 'libre', 'libres')}</span>
            </span>
          )}
        </span>
      )}
    </button>
  );
}
