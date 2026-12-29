'use client';

import { Popover } from '@base-ui/react/popover';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { BurstNotice } from '@/components/layout/burst-notice';
import { BurstReview } from '@/components/layout/burst-review';
import { PaymentsNotice } from '@/components/layout/payments-notice';
import { Button, SectionLabel, Skeleton } from '@/components/ui-pasto';
import { useClubRefresh } from '@/hooks/use-club-refresh';
import { usePendingPayments } from '@/hooks/use-turn-payments';
import { localDate } from '@/lib/format';
import {
  describeNotification,
  latestAt,
  needsAction,
  onlyToSolve,
  receivedAt,
  withoutNotification,
} from '@/lib/notifications';
import { clubService, notificationService } from '@/lib/services/panel.service';
import type { ClubNotification, ClubNotifications } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Campana con lo que pasó en el club. Cada persona tiene la suya: abrirla o vaciarla no le cambia nada a otra. */
export function NotificationBell({
  clubId,
  timezone,
  className,
}: {
  clubId: string;
  timezone: string | undefined;
  className?: string;
}) {
  const qc = useQueryClient();
  const queryKey = ['notifications', clubId];
  const [open, setOpen] = useState(false);
  // Las que eran nuevas al abrir: ya no cuentan, pero siguen resaltadas hasta que se cierra.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useClubRefresh(clubId);
  const list = useQuery({
    queryKey,
    queryFn: () => notificationService.list(clubId),
    refetchOnWindowFocus: false, // La refresca useClubRefresh.
  });
  // La alerta de reservas falsas se calcula aparte: dura hasta que alguien la revisa, no se marca como vista.
  const alerts = useQuery({
    queryKey: ['alerts', clubId],
    queryFn: () => clubService.alerts(clubId),
    refetchOnWindowFocus: false, // La refresca useClubRefresh.
  });
  const burst = alerts.data?.burst ?? null;
  const [reviewing, setReviewing] = useState(false);
  const data = list.data;
  // La ráfaga cuenta cuando se puede mostrar: sin la hora del club el aviso no se dibuja.
  const unread = (data?.unread ?? 0) + (burst && timezone ? 1 : 0);
  const payments = usePendingPayments(clubId).data;
  const owed = payments && payments.count > 0 ? payments : null;
  const news = data?.items.filter((n) => !needsAction(n)) ?? [];

  /** Cambia la lista ya mismo. Primero corta la consulta en vuelo, que traería de vuelta lo de antes. */
  const change = async (fn: (d: ClubNotifications) => ClubNotifications) => {
    await qc.cancelQueries({ queryKey });
    qc.setQueryData<ClubNotifications>(queryKey, (d) => d && fn(d));
  };
  const refresh = () => qc.invalidateQueries({ queryKey });
  // Con otro cambio en camino no se consulta: la respuesta traería de vuelta lo que ese todavía está quitando.
  const refreshAfterLast = () => {
    if (qc.isMutating({ mutationKey: queryKey }) === 1) void refresh();
  };
  const onError = (e: Error) => toast.error(e.message);

  // Sin aviso si falla: la próxima consulta las trae como nuevas y, con la campana abierta, se vuelve a marcar.
  const { mutate: markSeen } = useMutation({
    mutationKey: queryKey,
    mutationFn: (until: string) => notificationService.seen(clubId, until),
    onMutate: () => change((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, unread: false })) })),
    onSuccess: refreshAfterLast,
    onError: () => qc.invalidateQueries({ queryKey, refetchType: 'none' }),
  });
  const dismiss = useMutation({
    mutationKey: queryKey,
    mutationFn: (key: string) => notificationService.dismiss(clubId, key),
    onMutate: (key) => change((d) => withoutNotification(d, key)),
    onError,
    onSettled: refreshAfterLast,
  });
  const clear = useMutation({
    mutationKey: queryKey,
    mutationFn: (until: string) => notificationService.clear(clubId, until),
    onMutate: () => change(onlyToSolve),
    onError,
    onSettled: refreshAfterLast,
  });

  useEffect(() => {
    if (!open || !data?.unread) return;
    const keys = data.items.filter((n) => n.unread).map((n) => n.key);
    setFresh((f) => new Set([...f, ...keys]));
    markSeen(latestAt(data.items));
  }, [open, data, markSeen]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setFresh(new Set());
    // Con un cambio en camino no hace falta: refresca al terminar.
    else if (!qc.isMutating({ mutationKey: queryKey })) void refresh();
  };
  // Al girar el celular el desplegable queda con la posición de antes.
  useEffect(() => {
    if (!open) return;
    const landscape = window.matchMedia('(orientation: landscape)');
    const close = () => {
      setOpen(false);
      setFresh(new Set());
    };
    landscape.addEventListener('change', close);
    return () => landscape.removeEventListener('change', close);
  }, [open]);

  /** El botón tocado desaparece: el foco pasa al de la siguiente (o la anterior) para no perder el lugar. */
  const focusNext = (removed: HTMLElement) => {
    const buttons = [...(popup.current?.querySelectorAll<HTMLElement>('[data-dismiss]') ?? [])];
    const i = buttons.indexOf(removed);
    (buttons[i + 1] ?? buttons[i - 1] ?? popup.current)?.focus();
  };

  const today = timezone ? localDate(new Date().toISOString(), timezone) : '';
  const groups: [string, ClubNotification[]][] = data
    ? [
        ['Para resolver', data.items.filter(needsAction)],
        ['Novedades', data.items.filter((n) => !needsAction(n))],
      ]
    : [];

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        ref={trigger}
        aria-label={unread ? `Notificaciones, ${unread} ${unread === 1 ? 'nueva' : 'nuevas'}` : 'Notificaciones'}
        className={cn('relative grid size-11 shrink-0 place-items-center rounded-xl', className)}
      >
        <Bell className="size-5.5" aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs leading-none font-bold text-destructive-foreground tabular-nums"
          >
            {unread}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={12} className="z-30">
          <Popover.Popup
            ref={popup}
            initialFocus={popup}
            className="flex max-h-[min(var(--available-height),36rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl outline-none"
          >
            <div className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b pr-2 pl-4">
              <Popover.Title className="text-lg font-bold">Notificaciones</Popover.Title>
              {news.length > 0 && (
                <button
                  type="button"
                  disabled={clear.isPending}
                  className="min-h-11 rounded-xl px-2 text-sm font-semibold text-primary hover:bg-muted"
                  onClick={() => {
                    clear.mutate(latestAt(news));
                    popup.current?.focus();
                  }}
                >
                  Eliminar todas
                </button>
              )}
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              {burst && timezone && (
                <BurstNotice
                  burst={burst}
                  timezone={timezone}
                  onReview={() => {
                    // La hoja devuelve el foco a donde estaba al abrirse, y este botón se va con el desplegable.
                    trigger.current?.focus();
                    onOpenChange(false);
                    setReviewing(true);
                  }}
                />
              )}
              {data && timezone ? (
                data.items.length === 0 && !owed ? (
                  !burst && (
                    <p className="px-4 py-8 text-center text-sm">
                      No tenés notificaciones. Acá te avisamos cuando entre o se cancele una reserva.
                    </p>
                  )
                ) : (
                  groups.map(
                    ([label, items]) =>
                      (items.length > 0 || (owed && label === 'Para resolver')) && (
                        <section key={label} aria-label={label} className="not-first:border-t">
                          {label === 'Para resolver' && (
                            <SectionLabel className="px-4 pt-3 pb-1 text-foreground">{label}</SectionLabel>
                          )}
                          <ul className="divide-y">
                            {owed && label === 'Para resolver' && (
                              <PaymentsNotice clubId={clubId} pending={owed} onGo={() => onOpenChange(false)} />
                            )}
                            {items.map((n) => (
                              <Item
                                key={n.key}
                                notification={n}
                                isNew={n.unread || fresh.has(n.key)}
                                text={describeNotification(n, clubId, timezone, today)}
                                received={receivedAt(n, timezone, today)}
                                onGo={() => onOpenChange(false)}
                                // Lo que hay que resolver se va solo al resolverlo.
                                onDismiss={
                                  needsAction(n)
                                    ? undefined
                                    : (button) => {
                                        dismiss.mutate(n.key);
                                        focusNext(button);
                                      }
                                }
                              />
                            ))}
                          </ul>
                        </section>
                      ),
                  )
                )
              ) : list.error ? (
                <div className="p-4 text-sm">
                  <p role="alert">{list.error.message}</p>
                  <Button size="md" variant="ghost" className="mt-3" onClick={() => void list.refetch()}>
                    Reintentar
                  </Button>
                </div>
              ) : (
                <div role="status" aria-label="Cargando las notificaciones…" className="flex flex-col gap-3 p-4">
                  <Skeleton className="h-11" />
                  <Skeleton className="h-11" />
                  <Skeleton className="h-11" />
                </div>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
      {/* Fuera de la barra fija del layout: adentro quedaría atrapada en su capa (z-20). */}
      {reviewing &&
        burst &&
        timezone &&
        createPortal(
          <BurstReview
            clubId={clubId}
            timezone={timezone}
            bookings={burst.bookings}
            onClose={() => setReviewing(false)}
          />,
          document.body,
        )}
    </Popover.Root>
  );
}

function Item({
  notification,
  text,
  received,
  isNew,
  onGo,
  onDismiss,
}: {
  notification: ClubNotification;
  text: ReturnType<typeof describeNotification>;
  received: string;
  isNew: boolean;
  onGo: () => void;
  onDismiss?: (button: HTMLElement) => void;
}) {
  return (
    <li className={cn('flex items-start', isNew && (needsAction(notification) ? 'bg-warning-soft' : 'bg-primary/15'))}>
      <Link
        href={text.href}
        onClick={onGo}
        className={cn('flex min-w-0 flex-1 gap-2.5 py-3 pl-4', !onDismiss && 'pr-4')}
      >
        <span
          aria-hidden
          className={cn('mt-1.5 size-2 shrink-0 rounded-full', needsAction(notification) ? 'bg-warning' : 'bg-primary')}
        />
        <span className="min-w-0 text-sm">
          <b className="block break-words">
            {isNew && <span className="sr-only">Nueva: </span>}
            {text.title}
          </b>
          <span className="block text-[13px]">{text.detail}</span>
          <span className="block text-[13px]">{received}</span>
        </span>
      </Link>
      {onDismiss && (
        <button
          type="button"
          data-dismiss
          aria-label={`Quitar: ${text.title}`}
          onClick={(e) => onDismiss(e.currentTarget)}
          // El foco salta al siguiente: con Enter apretado se irían quitando todas.
          onKeyDown={(e) => e.repeat && e.preventDefault()}
          className="m-1 grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted"
        >
          <X className="size-4.5" aria-hidden />
        </button>
      )}
    </li>
  );
}
