import { Suspense } from 'react';
import { AgendaPage } from '@/components/agenda/agenda-page';
import { AgendaPageSkeleton } from '@/components/agenda/agenda-skeleton';

export default async function HoyPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return (
    <Suspense fallback={<AgendaPageSkeleton />}>
      <AgendaPage clubId={clubId} />
    </Suspense>
  );
}
