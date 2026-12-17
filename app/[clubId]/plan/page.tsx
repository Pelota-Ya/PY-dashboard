import { PlanView } from '@/components/plan/plan-view';

export default async function PlanPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <PlanView clubId={clubId} />;
}
