import { Card } from '@/components/ui-pasto';
import { formatDateMedium, formatPrice } from '@/lib/format';
import { planBadge, planBar, planDueLabel, planHint, type PlanBadge } from '@/lib/plan';
import type { ClubPlan } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

const PILL: Record<PlanBadge['tone'], string> = {
  ok: 'bg-secondary text-secondary-foreground',
  warn: 'bg-warning-soft text-warning-foreground',
  bad: 'bg-destructive-soft text-destructive-ink',
};

/** Tarjeta "abono": hasta qué día está pago, cuánto falta y cuánto sale. */
export function PlanHero({ plan: p }: { plan: ClubPlan }) {
  const badge = planBadge(p);
  if (!badge || !p.dueOn) {
    return (
      <Card className="p-4">
        <p className="font-bold">Todavía no hay un plan cargado para tu club.</p>
      </Card>
    );
  }
  const bar = planBar(p);
  return (
    <Card
      className={cn(
        'p-5 md:p-6',
        badge.tone === 'warn' && 'border-warning',
        badge.tone === 'bad' && 'border-destructive',
      )}
    >
      <span className={cn('inline-flex rounded-full px-3 py-1 text-[13px] font-bold', PILL[badge.tone])}>
        {badge.text}
      </span>
      <p className="mt-3 text-[13px] font-bold tracking-[0.08em] text-muted-foreground uppercase">{planDueLabel(p)}</p>
      <p className="font-display text-[44px] leading-none font-bold md:text-[56px]">{formatDateMedium(p.dueOn)}</p>
      <p className="mt-2 text-muted-foreground">{planHint(p)}</p>

      {bar && (
        <div className="mt-5">
          <div className="relative h-3 overflow-hidden rounded-full bg-primary" aria-hidden>
            {bar.trial > 0 && (
              <div
                className="absolute inset-y-0 left-0 border-r-2 border-dashed border-primary bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]"
                style={{ width: `${bar.trial * 100}%` }}
              />
            )}
            {bar.now >= 0 && (
              <div
                className="absolute inset-y-0 w-1 rounded-full bg-foreground"
                style={{ left: `${bar.now * 100}%` }}
              />
            )}
          </div>
          <div className="mt-2 flex justify-between gap-3 text-[13px]">
            {bar.legend.map(([label, value], i) => (
              <p key={label} className={cn(i > 0 && 'text-right')}>
                <span className="block text-muted-foreground">{label}</span>
                <span className="font-bold">{value}</span>
              </p>
            ))}
          </div>
        </div>
      )}

      {p.price !== null && (
        <div className="mt-5 flex items-baseline justify-between gap-3 border-t pt-4">
          <p className="text-muted-foreground">Plan del club</p>
          <p>
            <span className="text-2xl font-bold">{formatPrice(p.price)}</span>
            <span className="text-muted-foreground"> / mes</span>
          </p>
        </div>
      )}
    </Card>
  );
}
