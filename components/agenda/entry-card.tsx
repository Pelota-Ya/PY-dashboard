import { CloudRain, Globe, Hourglass, Phone, Repeat, Sparkles, UserX, XCircle } from 'lucide-react';
import { SOURCE_LABEL, type AgendaEntry } from '@/lib/agenda';
import { formatPhone, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const BORDER = {
  web: 'border-l-source-web',
  manual: 'border-l-source-manual',
  recurring: 'border-l-source-recurring',
} as const;
const BADGE = {
  web: 'bg-source-web-bg text-source-web',
  manual: 'bg-source-manual-bg text-source-manual',
  recurring: 'bg-source-recurring-bg text-source-recurring',
} as const;
const ICON = { web: Globe, manual: Phone, recurring: Repeat } as const;
/** Cancelada: tenue con colores que pasan AA (sin opacity, que bajaba el contraste de todo, incluida la marca). */
const CANCELLED = 'border-l-muted-foreground/50 bg-muted text-muted-foreground';

/** Una reserva (con su origen) o un bloqueo (rayado) en la agenda. Los huecos libres van en FreeRow. */
export function EntryCard({
  entry,
  timezone,
  onOpen,
  children,
}: {
  entry: Extract<AgendaEntry, { type: 'booking' }>;
  timezone: string;
  onOpen: () => void;
  /** Debajo de los datos (contador del turno, "Deslizá: empezaron"): fuera del botón que abre el detalle. */
  children?: React.ReactNode;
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
            : 'bg-[repeating-linear-gradient(135deg,#f1f2ed_0_8px,#e8eae3_8px_16px)]',
        )}
      >
        <b className="flex items-center gap-1.5">
          <CloudRain className="size-4" aria-hidden /> Bloqueada · {b.blockReason}
        </b>
        <p className="text-[13px] text-muted-foreground">
          {entry.courtName} · {time}
        </p>
        <StatusMarks b={b} />
      </button>
    );
  }
  const Icon = ICON[b.source];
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
      {/* El padding va en el botón: toda la tarjeta (salvo el contador) abre el detalle. */}
      <button
        type="button"
        onClick={onOpen}
        className="block w-full rounded-[var(--radius)] px-3 py-2.5 text-left transition-colors duration-150 active:bg-muted"
      >
        <span className="flex items-center justify-between gap-2">
          <b className="truncate">{b.customer?.name ?? 'Sin nombre'}</b>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold',
              b.status === 'cancelled' ? 'bg-card text-muted-foreground' : BADGE[b.source],
            )}
          >
            <Icon className="size-3" aria-hidden /> {SOURCE_LABEL[b.source]}
            {b.moved && ' · cambiado'}
          </span>
        </span>
        <span className="block text-[13px] text-muted-foreground">
          {entry.courtName} · {time}
          {b.customer && (
            <>
              {/* El "·" va con el celular: si no entra en la línea, bajan juntos (no queda colgando). */}{' '}
              <span className="whitespace-nowrap">· {formatPhone(b.customer.phone)}</span>
            </>
          )}
        </span>
        <StatusMarks b={b} />
      </button>
      {children && <div className="-mt-1 px-3 pb-2.5">{children}</div>}
    </div>
  );
}

const MARK = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold';

/** Marcas del freno al acaparamiento. Siempre con texto, nunca solo color. */
function StatusMarks({ b }: { b: Extract<AgendaEntry, { type: 'booking' }>['booking'] }) {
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
  if (!pending && !noShow && !isNew) return null;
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
      {isNew && !pending && (
        <span className={cn(MARK, 'bg-secondary text-primary')}>
          <Sparkles className="size-3" aria-hidden /> Cliente nuevo
        </span>
      )}
    </span>
  );
}
