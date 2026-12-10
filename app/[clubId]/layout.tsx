'use client';

import { useQuery } from '@tanstack/react-query';
import { use, useEffect } from 'react';
import { LogoutButton } from '@/components/layout/logout-button';
import { PanelNav } from '@/components/layout/panel-nav';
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

  if (club.error) {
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
      <PanelNav clubId={clubId} clubName={club.error ? '' : club.data?.name} />
      <div className="min-w-0 flex-1 pb-44 md:pb-8">{children}</div>
    </div>
  );
}
