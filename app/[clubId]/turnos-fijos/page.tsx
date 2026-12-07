import { Suspense } from 'react';
import { RecurringView } from '@/components/recurring/recurring-view';

export default async function TurnosFijosPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return (
    <Suspense>
      <RecurringView clubId={clubId} />
    </Suspense>
  );
}
