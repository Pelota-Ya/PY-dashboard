import { CloudRain, Hourglass, Plus, UserX } from 'lucide-react';
import { BLOCK, SOURCE } from '@/components/agenda/week-items';
import { PaymentPill } from '@/components/payments/payment-pill';
import type { GridY } from '@/components/week/time-grid';
import { closedRanges, sideBySide } from '@/lib/agenda-day';
import type { AgendaWeekDay, WeekBlock, WeekFree } from '@/lib/agenda-week';
import { formatPrice, formatTime } from '@/lib/format';
import { paymentMark } from '@/lib/payments';
import { cn } from '@/lib/utils';

/** Un bloqueo cortado a los 15 minutos igual tiene que poder leerse y tocarse. */
const MIN_BLOCK_PX = 24;

/** Turnos, bloqueos y huecos libres de una cancha en el Día, mezclados por hora (el Tab los recorre como se ven). */
export function DayCourtItems({
  day,
  courtName,
  y,
  timezone,
  onOpen,
  onFree,
}: {
  day: AgendaWeekDay;
  courtName: string;
  y: GridY;
  timezone: string;
  onOpen: (bookingId: string) => void;
  onFree: (free: WeekFree) => void;
}) {
  const items = [
    ...day.blocks.map((b) => ({ at: b.from, block: b })),
    ...day.free.map((f) => ({ at: f.from, free: f })),
  ].sort((a, b) => a.at - b.at);
  const lanes = sideBySide(day.blocks);
  return items.map((item) => {
    if ('block' in item) {
      return (
        <BookingBlock
          key={item.block.booking.id}
          block={item.block}
          lane={lanes.get(item.block)!}
          past={day.pastUntil !== null && item.block.to <= day.pastUntil}
          courtName={courtName}
          y={y}
          timezone={timezone}
          onOpen={onOpen}
        />
      );
    }
    const { free } = item;
    const time = formatTime(free.startsAt, timezone);
    // La hora va arriba, donde empieza: centrada en uno de 90 minutos parecía arrancar más tarde.
    return (
      <button
        key={free.startsAt}
        type="button"
        onClick={() => onFree(free)}
        aria-label={`Cargar turno en ${courtName} a las ${time}, ${formatPrice(free.price)}`}
        className="absolute inset-x-1 flex items-start justify-between gap-2 rounded-md border-[1.5px] border-transparent bg-card px-2 pt-[9px] text-sm font-semibold text-primary tabular-nums hover:border-primary hover:bg-secondary hover:text-secondary-foreground focus-visible:border-primary focus-visible:bg-secondary"
        style={{ top: y(free.from) + 1, height: y(free.to) - y(free.from) - 2 }}
      >
        <span className="flex items-center gap-1">
          <Plus className="size-4" aria-hidden /> {time}
        </span>
        <span className="truncate text-xs leading-5 font-medium text-muted-foreground">{formatPrice(free.price)}</span>
      </button>
    );
  });
}

function BookingBlock({
  block,
  lane,
  past,
  courtName,
  y,
  timezone,
  onOpen,
}: {
  block: WeekBlock;
  lane: { index: number; of: number };
  past: boolean;
  courtName: string;
  y: GridY;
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
  const end = formatTime(b.endsAt, timezone);
  // Las mismas marcas que la tarjeta de la lista.
  const mark = !isBlock && b.source === 'recurring' ? ` Fijo${b.moved ? ' · cambiado' : ''}` : '';
  const what = isBlock ? 'bloqueo' : source.label;
  const isNew = b.source === 'web' && b.customerTier === 'new';
  const payment = paymentMark(b, new Date());
  const status = pending
    ? ', pendiente de aprobar'
    : noShow
      ? ', no vino'
      : payment
        ? `, ${payment.long.toLowerCase()}`
        : '';
  return (
    <button
      type="button"
      onClick={() => onOpen(b.id)}
      aria-label={`${title}${mark}, ${what}${isNew ? ', cliente nuevo' : ''}${status}, ${courtName} de ${start} a ${end}. Ver el detalle`}
      className={cn(
        'absolute z-[1] flex flex-col justify-start overflow-hidden rounded-md border border-l-[4px] px-1.5 py-1 text-left text-foreground shadow-sm',
        isBlock ? BLOCK : source.className,
        pending && 'border-dashed border-warning bg-warning-soft',
        noShow && 'border-l-muted-foreground bg-card',
        // Atenuado sin opacity (bajaba el contraste del texto): el turno ya terminó. El que debe queda en color.
        past && (!payment || payment.tone === 'paid') && 'grayscale',
      )}
      style={{
        top: y(block.from) + 1,
        height: Math.max(MIN_BLOCK_PX, y(block.to) - y(block.from) - 2),
        left: `calc(4px + (100% - 8px) * ${lane.index / lane.of})`,
        width: `calc((100% - 8px) / ${lane.of})`,
      }}
    >
      <span className="flex w-full items-center gap-1 text-sm leading-tight font-bold">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className={cn('truncate', noShow && 'line-through')}>{title}</span>
      </span>
      {payment ? (
        <span className="mt-0.5 flex w-full items-center gap-1 text-xs leading-tight tabular-nums">
          {start} <PaymentPill mark={payment} short />
        </span>
      ) : (
        <span className="w-full truncate text-xs leading-tight tabular-nums">
          {pending ? `Sin confirmar · ${start}` : noShow ? `No vino · ${start}` : `${start}–${end}`}
          {b.moved && ' · cambiado'}
          {isNew && ' · nuevo'}
        </span>
      )}
    </button>
  );
}

/** "Cerrada" en los ratos en que esta cancha no abre y otra sí: el gris solo no alcanza para entenderlo. */
export function ClosedRanges({
  open,
  from,
  to,
  y,
}: {
  open: { from: number; to: number }[];
  from: number;
  to: number;
  y: GridY;
}) {
  return closedRanges(open, from, to).map((r) => (
    <span
      key={r.from}
      className="absolute inset-x-0 grid place-items-center text-xs text-muted-foreground"
      style={{ top: y(r.from), height: y(r.to) - y(r.from) }}
    >
      Cerrada
    </span>
  ));
}
