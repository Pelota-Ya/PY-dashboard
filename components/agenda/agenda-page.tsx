'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useSearchParams } from 'next/navigation';
import { AgendaMonth } from '@/components/agenda/agenda-month';
import { AgendaView } from '@/components/agenda/agenda-view';
import { AgendaWeek } from '@/components/agenda/agenda-week';
import { BlockRangeButton } from '@/components/agenda/block-range-button';
import { RangeNav } from '@/components/agenda/range-nav';
import { RangeSwitch } from '@/components/agenda/range-switch';
import { monthTitle } from '@/lib/agenda-month';
import {
  type AgendaRange,
  agendaHref,
  MAX_DAYS_AWAY,
  mondayOf,
  readDate,
  readRange,
  readRangeDate,
  stepRange,
} from '@/lib/agenda-url';
import { weekTitle } from '@/lib/agenda-week';
import { addDays, localDate } from '@/lib/format';
import { monthOf } from '@/lib/month';
import { clubService } from '@/lib/services/panel.service';

/**
 * La Agenda: Día (lo de siempre), Semana o Mes. La vista y la fecha van en la URL (`?vista=semana&fecha=…`), así se
 * puede recargar o compartir el link sin perder nada.
 */
export function AgendaPage({ clubId }: { clubId: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const today = localDate(new Date().toISOString(), club.data?.timezone ?? 'America/Argentina/Buenos_Aires');
  const range = readRange(params.get('vista'));

  // Historial nativo, como las flechas del Día: no espera al server y Next mantiene useSearchParams al día. Cambiar de
  // vista suma una entrada (el "Atrás" del celular vuelve a la anterior); moverse con las flechas, no.
  // La cancha de la Semana viaja en la URL (también por el Mes), como en Turnos fijos.
  const court = params.get('cancha');
  const go = (r: AgendaRange, d: string, mode: 'push' | 'replace', c = court) =>
    window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', agendaHref(pathname, r, d, today, c));
  const fecha = readDate(params.get('fecha'));
  const switchTo = (r: AgendaRange) => {
    if (r === range) return;
    // Las flechas del Mes dejan el día 1: si es el mes de hoy, la otra vista abre hoy.
    const from = range === 'mes' && fecha && monthOf(fecha) === monthOf(today) ? today : (fecha ?? today);
    // El Mes más viejo empieza antes de lo que llega la Semana: ahí abre en la primera que se puede ver, no en hoy.
    const oldest = addDays(today, -MAX_DAYS_AWAY);
    go(r, range === 'mes' && r === 'semana' && from < oldest ? oldest : from, 'push');
  };

  if (range === 'dia') {
    return (
      <AgendaView
        clubId={clubId}
        switcher={
          <RangeSwitch value={range} onChange={switchTo} compact>
            <BlockRangeButton clubId={clubId} date={fecha ?? today} />
          </RangeSwitch>
        }
      />
    );
  }

  const date = readRangeDate(fecha, today, range);
  const monday = mondayOf(date);
  const isCurrent = range === 'semana' ? monday === mondayOf(today) : monthOf(date) === monthOf(today);

  return (
    <main className="mx-auto max-w-5xl px-5 pt-3 md:pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold">
            {range === 'semana' ? weekTitle(monday, addDays(monday, 6), today) : monthTitle(monthOf(date))}
          </h1>
        </div>
        <RangeNav
          range={range}
          prev={stepRange(range, date, -1, today)}
          next={stepRange(range, date, 1, today)}
          isCurrent={isCurrent}
          onChange={(d) => go(range, d, 'replace')}
          onToday={() => go(range, today, 'replace')}
        />
      </header>
      <RangeSwitch value={range} onChange={switchTo}>
        <BlockRangeButton clubId={clubId} date={date} />
      </RangeSwitch>
      {range === 'semana' ? (
        <AgendaWeek
          clubId={clubId}
          date={date}
          today={today}
          courtId={court}
          onCourt={(c) => go('semana', date, 'replace', c)}
        />
      ) : (
        <AgendaMonth clubId={clubId} date={date} today={today} onDay={(d) => go('dia', d, 'push')} />
      )}
    </main>
  );
}
