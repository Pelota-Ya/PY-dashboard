import { Suspense } from 'react';
import { RecurringPageSkeleton } from '@/components/recurring/recurring-skeleton';
import { RecurringView } from '@/components/recurring/recurring-view';

export default async function TurnosFijosPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return (
    <Suspense fallback={<RecurringPageSkeleton />}>
      <RecurringView clubId={clubId} />
    </Suspense>
  );
}
