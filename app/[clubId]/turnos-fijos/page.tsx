'use client';

import { use } from 'react';
import { RecurringView } from '@/components/recurring/recurring-view';

export default function TurnosFijosPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  return <RecurringView clubId={clubId} />;
}
