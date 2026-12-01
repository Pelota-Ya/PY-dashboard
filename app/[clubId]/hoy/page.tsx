import { Suspense } from 'react';
import { AgendaView } from '@/components/agenda/agenda-view';

export default async function HoyPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return (
    <Suspense>
      <AgendaView clubId={clubId} />
    </Suspense>
  );
}
