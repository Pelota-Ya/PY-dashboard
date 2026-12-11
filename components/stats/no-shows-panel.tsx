import { Users } from 'lucide-react';
import { Delta } from '@/components/stats/delta';
import { ButtonLink } from '@/components/ui-pasto';
import { plural } from '@/lib/agenda';
import { formatPrice } from '@/lib/format';
import { delta, formatPercent } from '@/lib/stats';
import type { PeriodStats } from '@/lib/types/panel';

/** Faltazos del período, quiénes faltaron más y el atajo a Clientes (ahí se ve y se ajusta cada jugador). */
export function NoShowsPanel({
  clubId,
  current,
  previous,
  vs,
}: {
  clubId: string;
  current: PeriodStats;
  previous: PeriodStats | null;
  vs: string;
}) {
  return (
    <>
      <p>
        <span className="font-[family-name:var(--font-display)] text-5xl leading-none font-extrabold tabular-nums">
          {current.noShows}
        </span>{' '}
        <span className="text-sm text-muted-foreground">
          {plural(current.noShows, 'turno sin aviso', 'turnos sin aviso')} ·{' '}
          {formatPercent(current.noShows / (current.bookings || 1))} de las reservas · {formatPrice(current.lostIncome)}{' '}
          sin cobrar
        </span>
      </p>
      <p className="mt-2">
        <Delta d={previous && delta(current.noShows, previous.noShows, 'abs', true)} vs={vs} />
      </p>
      {current.noShowCustomers.length > 0 && (
        <ul className="my-3 divide-y">
          {current.noShowCustomers.map((c) => (
            <li key={c.customerId ?? c.name} className="flex justify-between gap-3 py-2.5">
              <span className="min-w-0 truncate">{c.name}</span>
              <b className="shrink-0">
                {c.count} {plural(c.count, 'faltazo', 'faltazos')}
              </b>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href={`/${clubId}/clientes`} variant="ghost" size="md" className="mt-2">
        <Users aria-hidden /> Ver clientes
      </ButtonLink>
    </>
  );
}
