import { RecurringView } from '@/components/recurring/recurring-view';

// Sin <Suspense> propio, como la Agenda: ver app/[clubId]/hoy/page.tsx.
export default async function TurnosFijosPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <RecurringView clubId={clubId} />;
}
