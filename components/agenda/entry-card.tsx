import { CloudRain, Globe, Phone, Repeat } from 'lucide-react';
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

/** Una reserva (con su origen) o un bloqueo (rayado) en la agenda. Los huecos libres van en FreeRow. */
export function EntryCard({
  entry,
  timezone,
  onOpen,
}: {
  entry: Extract<AgendaEntry, { type: 'booking' }>;
  timezone: string;
  onOpen: () => void;
}) {
  const b = entry.booking;
  const time = `${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}`;
  if (b.kind === 'block') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-[var(--radius)] border border-l-[5px] border-l-source-block bg-[repeating-linear-gradient(135deg,#f1f2ed_0_8px,#e8eae3_8px_16px)] px-3 py-2.5 text-left"
      >
        <b className="flex items-center gap-1.5">
          <CloudRain className="size-4" aria-hidden /> Bloqueada · {b.blockReason}
        </b>
        <p className="text-[13px] text-muted-foreground">
          {entry.courtName} · {time}
        </p>
      </button>
    );
  }
  const Icon = ICON[b.source];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'w-full rounded-[var(--radius)] border border-l-[5px] bg-card px-3 py-2.5 text-left',
        BORDER[b.source],
        b.status === 'cancelled' && 'opacity-50 line-through',
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <b className="truncate">{b.customer?.name ?? 'Sin nombre'}</b>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold',
            BADGE[b.source],
          )}
        >
          <Icon className="size-3" aria-hidden /> {SOURCE_LABEL[b.source]}
        </span>
      </span>
      <span className="block text-[13px] text-muted-foreground">
        {entry.courtName} · {time}
        {b.customer ? ` · ${formatPhone(b.customer.phone)}` : ''}
      </span>
    </button>
  );
}
