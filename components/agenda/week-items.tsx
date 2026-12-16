import { CloudRain, Globe, Hourglass, Phone, Plus, Repeat, UserX } from 'lucide-react';
import type { GridY } from '@/components/week/time-grid';
import type { AgendaWeekDay, WeekBlock, WeekFree } from '@/lib/agenda-week';
import { formatDayLong, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

export const SOURCE = {
  web: { Icon: Globe, label: 'turno web', className: 'border-l-source-web bg-source-web-bg' },
  manual: { Icon: Phone, label: 'turno manual', className: 'border-l-source-manual bg-source-manual-bg' },
  recurring: { Icon: Repeat, label: 'turno fijo', className: 'border-l-source-recurring bg-source-recurring-bg' },
} as const;
/** Mismo rayado que el bloqueo en la lista del Día. */
export const BLOCK = 'border-l-source-block bg-[repeating-linear-gradient(135deg,var(--muted)_0_8px,var(--border)_8px_16px)]';

/** Lo más chico que se dibuja un turno: 44 px tocables, aunque dure menos que una fila. */
const MIN_BLOCK_PX = 44;

/** Turnos, bloqueos y huecos libres de un día de la Semana, mezclados por hora (el Tab los recorre como se ven). */
export function WeekDayItems({
  day,
  y,
  timezone,
  onOpen,
  onFree,
}: {
  day: AgendaWeekDay;
  y: GridY;
  timezone: string;
  onOpen: (bookingId: string) => void;
  onFree: (free: WeekFree) => void;
}) {
  const dayLabel = formatDayLong(day.date);
  const items = [
    ...day.blocks.map((b) => ({ at: b.from, block: b })),
    ...day.free.map((f) => ({ at: f.from, free: f })),
  ].sort((a, b) => a.at - b.at);
  return items.map((item) =>
    'block' in item ? (
      <BlockButton
        key={item.block.booking.id}
        block={item.block}
        y={y}
        past={day.isPast}
        dayLabel={dayLabel}
        timezone={timezone}
        onOpen={onOpen}
      />
    ) : (
      <button
        key={item.free.startsAt}
        type="button"
        onClick={() => onFree(item.free)}
        aria-label={`Cargar un turno el ${dayLabel} a las ${formatTime(item.free.startsAt, timezone)}`}
        className="absolute inset-x-1 flex items-start justify-center gap-1 rounded-md pt-1.5 text-[12px] text-muted-foreground hover:bg-secondary focus-visible:bg-secondary"
        style={{ top: y(item.free.from) + 1, height: y(item.free.to) - y(item.free.from) - 2 }}
      >
        <Plus className="size-3.5" aria-hidden />
        <span className="tabular-nums">{formatTime(item.free.startsAt, timezone)}</span>
      </button>
    ),
  );
}

function BlockButton({
  block,
  y,
  past,
  dayLabel,
  timezone,
  onOpen,
}: {
  block: WeekBlock;
  y: GridY;
  past: boolean;
  dayLabel: string;
  timezone: string;
  onOpen: (bookingId: string) => void;
}) {
  const b = block.booking;
  const isBlock = b.kind === 'block';
  const pending = b.status === 'pending_approval';
  const noShow = b.status === 'no_show';
  const source = SOURCE[b.source];
  const Icon = isBlock ? CloudRain : pending ? Hourglass : noShow ? UserX : source.Icon;
  const title = isBlock ? (b.blockReason ?? 'Bloqueada') : (b.customer?.name ?? 'Sin nombre');
  const start = formatTime(b.startsAt, timezone);
  const what = isBlock ? 'bloqueo' : source.label;
  const status = pending ? ', pendiente de aprobar' : noShow ? ', no vino' : '';
  return (
    <button
      type="button"
      onClick={() => onOpen(b.id)}
      aria-label={`${title}, ${what}${status}, ${dayLabel} de ${start} a ${formatTime(b.endsAt, timezone)}. Ver el detalle`}
      className={cn(
        'absolute inset-x-1 z-[1] flex flex-col justify-start overflow-hidden rounded-md border border-l-[4px] px-1.5 py-1 text-left text-foreground shadow-sm',
        isBlock ? BLOCK : source.className,
        pending && 'border-dashed border-warning bg-warning-soft',
        // Atenuado sin opacity (bajaba el contraste del texto): el día ya pasó.
        past && 'grayscale',
      )}
      style={{ top: y(block.from) + 1, height: Math.max(y(block.to) - y(block.from) - 2, MIN_BLOCK_PX) }}
    >
      <span className="block truncate text-[13px] leading-tight font-bold">{title}</span>
      <span className="flex items-center gap-1 text-[11px] leading-tight text-muted-foreground tabular-nums">
        <Icon className="size-3 shrink-0" aria-hidden /> {start}
      </span>
    </button>
  );
}
