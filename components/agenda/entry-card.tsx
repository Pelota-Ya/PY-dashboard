import { CloudRain, Hourglass, Play, Repeat, Sparkles, UserX, XCircle } from 'lucide-react';
import { PaymentPill } from '@/components/payments/payment-pill';
import { SOURCE_LABEL, type AgendaEntry } from '@/lib/agenda';
import { formatTime } from '@/lib/format';
import { isOver, paymentMark } from '@/lib/payments';
import { cn } from '@/lib/utils';

const BORDER = {
  web: 'border-l-source-web',
  manual: 'border-l-source-manual',
  recurring: 'border-l-source-recurring',
} as const;
/** Cancelada: tenue con colores que pasan AA (sin opacity, que bajaba el contraste de todo, incluida la marca). */
const CANCELLED = 'border-l-muted-foreground/50 bg-muted text-foreground/80';

/** Una reserva (con su origen) o un bloqueo (rayado) en la agenda. Los huecos libres van en FreeRow. */
export function EntryCard({
  entry,
  timezone,
  now,
  onOpen,
}: {
  entry: Extract<AgendaEntry, { type: 'booking' }>;
  timezone: string;
  now: Date;
  onOpen: () => void;
}) {
  const b = entry.booking;
  const time = `${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}`;
  if (b.kind === 'block') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'w-full rounded-[var(--radius)] border border-l-[5px] border-l-source-block px-3 py-2.5 text-left',
          b.status === 'cancelled'
            ? CANCELLED
            : 'bg-[repeating-linear-gradient(135deg,var(--muted)_0_8px,var(--border)_8px_16px)]',
        )}
      >
        <b className="flex items-center gap-1.5">
          <CloudRain className="size-4" aria-hidden /> Bloqueada · {b.blockReason}
        </b>
        <CourtAndTime court={entry.courtName} time={time} />
        <StatusMarks b={b} now={now} />
      </button>
    );
  }
  return (
    <div
      className={cn(
        'w-full rounded-[var(--radius)] border border-l-[5px] bg-card',
        b.status === 'cancelled' ? CANCELLED : BORDER[b.source],
        b.status === 'pending_approval' && 'border-dashed border-warning bg-warning-soft',
        // Atenuada con el fondo y no con opacidad: con opacity-70 el texto no llegaba a AA.
        b.status === 'no_show' && 'bg-muted',
      )}
    >
      {/* El padding va en el botón: toda la tarjeta abre el detalle. */}
      <button
        type="button"
        onClick={onOpen}
        className="block w-full rounded-[var(--radius)] px-3 py-2.5 text-left transition-colors duration-150 active:bg-muted"
      >
        <span className="flex items-center justify-between gap-2">
          <b className="truncate">{b.customer?.name ?? 'Sin nombre'}</b>
          {/* Web y manual no llevan marca: el origen está en el detalle. */}
          {b.source === 'recurring' && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold',
                b.status === 'cancelled' ? 'bg-card' : 'bg-source-recurring-bg text-source-recurring',
              )}
            >
              <Repeat className="size-3" aria-hidden /> {SOURCE_LABEL.recurring}
              {b.moved && ' · cambiado'}
            </span>
          )}
        </span>
        <CourtAndTime court={entry.courtName} time={time} />
        <StatusMarks b={b} now={now} />
      </button>
    </div>
  );
}

/** La cancha, bien grande: es lo que el encargado busca de un vistazo. */
function CourtAndTime({ court, time }: { court: string; time: string }) {
  return (
    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
      <span className="font-[family-name:var(--font-display)] text-xl leading-tight font-bold">{court}</span>
      <span className="text-[15px] font-medium whitespace-nowrap text-foreground/80 tabular-nums">{time}</span>
    </span>
  );
}

const MARK = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold';

/** Marcas del freno al acaparamiento. Siempre con texto, nunca solo color. */
function StatusMarks({ b, now }: { b: Extract<AgendaEntry, { type: 'booking' }>['booking']; now: Date }) {
  const pending = b.status === 'pending_approval';
  const noShow = b.status === 'no_show';
  const cancelled = b.status === 'cancelled';
  const isNew = b.source === 'web' && b.customerTier === 'new';
  if (cancelled) {
    return (
      <span className="mt-1.5 flex flex-wrap gap-1.5">
        {/* Fondo blanco: el rojo sobre rojo al 10 % encima del gris de la tarjeta no llegaba a 4,5:1. */}
        <span className={cn(MARK, 'border border-destructive/40 bg-card text-destructive')}>
          <XCircle className="size-3" aria-hidden /> {b.kind === 'block' ? 'Desbloqueado' : 'Cancelado'}
        </span>
      </span>
    );
  }
  const payment = paymentMark(b, now);
  const playing =
    b.kind === 'booking' && b.status === 'confirmed' && Date.parse(b.startsAt) <= now.getTime() && !isOver(b, now);
  if (!pending && !noShow && !isNew && !payment && !playing) return null;
  return (
    <span className="mt-1.5 flex flex-wrap gap-1.5">
      {pending && (
        <span className={cn(MARK, 'bg-warning/20 text-warning-foreground')}>
          <Hourglass className="size-3" aria-hidden /> Pendiente de aprobar
        </span>
      )}
      {noShow && (
        // Fondo blanco, como "Cancelado": sobre la tarjeta gris, el rojo al 10 % daba 4,02:1.
        <span className={cn(MARK, 'border border-destructive/40 bg-card text-destructive')}>
          <UserX className="size-3" aria-hidden /> No vino
        </span>
      )}
      {payment && <PaymentPill mark={payment} />}
      {playing && (
        <span className={cn(MARK, 'bg-secondary text-primary')}>
          <Play className="size-3" aria-hidden /> En juego
        </span>
      )}
      {isNew && !pending && (
        <span className={cn(MARK, 'bg-secondary text-primary')}>
          <Sparkles className="size-3" aria-hidden /> Cliente nuevo
        </span>
      )}
    </span>
  );
}
