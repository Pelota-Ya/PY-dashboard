import { Suspense } from 'react';
import { AgendaPageSkeleton } from '@/components/agenda/agenda-skeleton';
import { AgendaView } from '@/components/agenda/agenda-view';

export default async function HoyPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return (
    <Suspense fallback={<AgendaPageSkeleton />}>
      <AgendaView clubId={clubId} />
    </Suspense>
  );
}
