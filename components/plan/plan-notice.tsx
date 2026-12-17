'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePlan } from '@/hooks/use-plan';
import { attentionText, needsAttention } from '@/lib/plan';
import { cn } from '@/lib/utils';

/** Aviso arriba del panel, solo para el dueño, cuando el plan vence en 7 días o menos o ya venció. */
export function PlanNotice({ clubId }: { clubId: string }) {
  const pathname = usePathname();
  const { plan } = usePlan(clubId);
  const p = plan.data;
  if (!p || !needsAttention(p) || pathname.startsWith(`/${clubId}/plan`)) return null;
  const overdue = p.state === 'overdue';
  return (
    <Link
      href={`/${clubId}/plan`}
      className={cn(
        'mx-5 mt-3 flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold md:mx-auto md:max-w-3xl',
        overdue ? 'bg-destructive text-destructive-foreground' : 'bg-accent text-accent-foreground',
      )}
    >
      <AlertTriangle className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{attentionText(p)}</span>
      <span className="shrink-0 underline underline-offset-2">Ver cómo pagar</span>
    </Link>
  );
}
