'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Info, Lock, MessageCircle } from 'lucide-react';
import { LoadError } from '@/components/agenda/load-error';
import { CopyRow } from '@/components/plan/copy-row';
import { PlanHero } from '@/components/plan/plan-hero';
import { buttonVariants, ButtonLink, Card, SectionLabel, Skeleton } from '@/components/ui-pasto';
import { usePlan } from '@/hooks/use-plan';
import { formatPrice } from '@/lib/format';
import { formatDate, METHOD_LABEL, needsAttention, periodLabel } from '@/lib/plan';
import { clubService } from '@/lib/services/panel.service';
import { cn } from '@/lib/utils';
import { SUPPORT_WHATSAPP, whatsappUrl } from '@/lib/whatsapp';

const main = 'mx-auto max-w-3xl lg:max-w-5xl px-5 pt-3 pb-28 md:pt-[max(1.25rem,env(safe-area-inset-top))] md:pb-16';

/** "Mi plan": hasta cuándo está pago Pelota Ya, cuánto sale y cómo pagarlo. Solo el dueño. */
export function PlanView({ clubId }: { clubId: string }) {
  const { access, plan } = usePlan(clubId);
  const qc = useQueryClient();
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });

  if (access.isLoading || (access.role === 'owner' && plan.isPending)) {
    return (
      <main className={main} aria-busy>
        <h1 className="text-[28px] font-bold">Mi plan</h1>
        <Skeleton className="mt-3 h-64" />
        <Skeleton className="mt-6 h-48" />
      </main>
    );
  }
  if (access.error || plan.isLoadingError) {
    return (
      <main className={main}>
        <h1 className="text-[28px] font-bold">Mi plan</h1>
        <LoadError
          message={(access.error ?? plan.error)?.message ?? 'No pudimos cargar tu plan.'}
          onRetry={() => void (access.error ? qc.refetchQueries({ queryKey: ['me'] }) : plan.refetch())}
        />
      </main>
    );
  }
  if (access.role !== 'owner' || !plan.data) {
    return (
      <main className="mx-auto flex max-w-sm flex-col items-center gap-3 px-5 pt-16 text-center">
        <span className="grid size-20 place-items-center rounded-3xl bg-secondary text-primary">
          <Lock className="size-10" aria-hidden />
        </span>
        <h1 className="text-[26px] font-bold">El plan lo ve el dueño</h1>
        <p className="text-muted-foreground">Lo que el club paga por Pelota Ya lo maneja el dueño del club.</p>
        <ButtonLink href={`/${clubId}/hoy`} size="md" className="mt-2">
          Ir a la agenda
        </ButtonLink>
      </main>
    );
  }

  const p = plan.data;
  const { alias, cbu, holder, mpLink, whatsapp } = p.howToPay;
  const receipt = whatsappUrl(
    whatsapp ?? undefined,
    `Hola, les mando el comprobante del pago de Pelota Ya${club.data ? ` de ${club.data.name}` : ''}.`,
  );
  const canPay = !!(alias || cbu || mpLink);
  const ask = whatsappUrl(SUPPORT_WHATSAPP, 'Hola, quiero saber cómo pagar Pelota Ya.');
  const calm = p.dueOn && p.state !== 'overdue' && !needsAttention(p);
  return (
    <main className={main}>
      <h1 className="text-[28px] font-bold">Mi plan</h1>
      <div className="mt-3 lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-5">
        <PlanHero plan={p} />
        <div>
          <SectionLabel className="lg:mt-0">Cómo pagar</SectionLabel>
          {canPay ? (
            <Card className="p-4">
              {mpLink && (
                <a
                  href={mpLink}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'mb-3')}
                >
                  Pagar con Mercado Pago <ExternalLink aria-hidden />
                </a>
              )}
              {(alias || cbu) && (
                <>
                  <p className="text-sm text-muted-foreground">
                    {mpLink ? 'O por transferencia:' : 'Por transferencia:'}
                  </p>
                  {alias && <CopyRow label="Alias" value={alias} />}
                  {cbu && <CopyRow label="CBU" value={cbu} />}
                  {holder && (
                    <div className="border-t py-2">
                      <p className="text-[13px] text-muted-foreground">Titular</p>
                      <p className="font-bold">{holder}</p>
                    </div>
                  )}
                </>
              )}
              {receipt ? (
                <a
                  href={receipt}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'mt-3 w-full')}
                >
                  <MessageCircle aria-hidden /> Mandar el comprobante por WhatsApp
                </a>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">Cuando pagues, mandanos el comprobante.</p>
              )}
            </Card>
          ) : (
            <Card className="p-4">
              <div className="flex gap-3">
                <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div>
                  <p className="font-bold">Todavía no cargamos los datos para pagar</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {calm ? `No tenés que pagar nada hasta el ${formatDate(p.dueOn!)}. ` : ''}
                    {ask ? 'Pedinos los datos y te los pasamos.' : 'Escribinos y te los pasamos.'}
                  </p>
                </div>
              </div>
              {ask && (
                <a
                  href={ask}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'mt-3 w-full')}
                >
                  <MessageCircle aria-hidden /> Pedir los datos por WhatsApp
                </a>
              )}
            </Card>
          )}

          <SectionLabel>Últimos pagos</SectionLabel>
          {p.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay pagos registrados.</p>
          ) : (
            <Card className="divide-y px-4">
              {p.payments.map((pay) => (
                <div key={pay.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-bold">{periodLabel(pay)}</p>
                    <p className="text-[13px] text-muted-foreground">
                      {METHOD_LABEL[pay.method]} · pagado el {formatDate(pay.paidOn)}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold">{formatPrice(pay.amount)}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}
