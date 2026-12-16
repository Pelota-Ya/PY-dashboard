import { TimersView } from '@/components/turn-timer/timers-view';

// Sin <Suspense> propio, como la Agenda: ver app/[clubId]/hoy/page.tsx.
export default async function CronometrosPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <TimersView clubId={clubId} />;
}
