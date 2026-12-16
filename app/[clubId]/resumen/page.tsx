import { StatsView } from '@/components/stats/stats-view';

// Sin <Suspense> propio, como la Agenda: ver app/[clubId]/hoy/page.tsx.
export default async function ResumenPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <StatsView clubId={clubId} />;
}
