'use client';

import { useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { PanelNav } from '@/components/layout/panel-nav';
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

  if (club.error) {
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">No tenés acceso a este club</h1>
        <p className="mt-2 text-muted-foreground">{club.error.message}</p>
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh">
      <PanelNav clubId={clubId} clubName={club.data?.name ?? ' '} />
      <div className="min-w-0 flex-1 pb-28 md:pb-8">{children}</div>
    </div>
  );
}
