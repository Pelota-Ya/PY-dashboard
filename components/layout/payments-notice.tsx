import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { chargeHref, pendingText } from '@/lib/payments';
import type { PendingPayments } from '@/lib/types/panel';

/** Un solo aviso en la campana por todo lo que falta cobrar. Se va solo al cobrarlo, y no suma al numerito rojo. */
export function PaymentsNotice({
  clubId,
  pending,
  onGo,
}: {
  clubId: string;
  pending: PendingPayments;
  onGo: () => void;
}) {
  return (
    <li className="bg-warning-soft">
      <Link href={chargeHref(clubId)} onClick={onGo} className="flex min-h-14 items-center gap-2 px-4 py-3">
        <span className="min-w-0 flex-1">
          <b className="block text-sm tabular-nums">Cobros pendientes: {formatPrice(pending.total)}</b>
          <span className="block text-[13px]">{pendingText(pending)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}
