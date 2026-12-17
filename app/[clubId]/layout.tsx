'use client';

import { useQuery } from '@tanstack/react-query';
import { use, useEffect } from 'react';
import { LoadError } from '@/components/agenda/load-error';
import { LogoutButton } from '@/components/layout/logout-button';
import { ClubSwitch } from '@/components/layout/club-switch';
import { NotificationBell } from '@/components/layout/notification-bell';
import { PanelNav } from '@/components/layout/panel-nav';
import { PlanNotice } from '@/components/plan/plan-notice';
import { ApiError } from '@/lib/api-client';
import { rememberClub } from '@/lib/last-club';
import { clubService } from '@/lib/services/panel.service';

export default function ClubLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clubId: string }>;
}) {
  const { clubId } = use(params);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  // Solo si tiene acceso: un link viejo a un club ajeno no pisa el último club usado.
  useEffect(() => {
    if (club.isSuccess) rememberClub(clubId);
  }, [club.isSuccess, clubId]);

  // Un 4xx no se arregla reintentando (429 sí: es el límite de pedidos).
  const denied =
    club.error instanceof ApiError && club.error.status >= 400 && club.error.status < 500 && club.error.status !== 429;
  // Solo si nunca cargó: un refresco que falla no tapa la pantalla que ya se está usando.
  if (club.isLoadingError && !denied) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">No pudimos cargar el club</h1>
        <LoadError message={club.error.message} onRetry={() => club.refetch()} />
      </main>
    );
  }
  if (club.error && denied) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">No tenés acceso a este club</h1>
        <p className="mt-2 text-muted-foreground">{club.error.message}</p>
        <p className="mt-4 text-muted-foreground">¿Entraste con otra cuenta?</p>
        <LogoutButton className="-ml-3 text-primary hover:bg-muted" />
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh">
      <PanelNav clubId={clubId} clubName={club.data?.name} />
      <div className="min-w-0 flex-1 pb-44 md:pr-10 md:pb-8">
        {/* En el celular, una barra fija con el club y la campana. En la compu, solo la campana: en el renglón de las
            flechas de la Agenda, sobre el margen derecho (`md:pr-10`) para no tapar nada al bajar. */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-background pt-[env(safe-area-inset-top)] pr-2.5 pl-5 md:-mr-8 md:h-0 md:items-start md:justify-end md:border-0 md:p-0">
          <ClubSwitch
            name={club.data?.name}
            className="min-w-0 flex-1 text-sm font-semibold text-muted-foreground md:hidden"
          />
          <NotificationBell
            clubId={clubId}
            timezone={club.data?.timezone}
            className="my-0.5 hover:bg-muted md:mt-[max(1.25rem,env(safe-area-inset-top))] md:border md:bg-card"
          />
        </div>
        <PlanNotice clubId={clubId} />
        {children}
      </div>
    </div>
  );
}
