import { Suspense } from 'react';
import { StatsView } from '@/components/stats/stats-view';

export default async function ResumenPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  // useSearchParams (el período va en la URL) pide un Suspense arriba.
  return (
    <Suspense>
      <StatsView clubId={clubId} />
    </Suspense>
  );
}
