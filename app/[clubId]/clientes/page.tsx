import { CustomersView } from '@/components/customers/customers-view';

export default async function ClientesPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <CustomersView clubId={clubId} />;
}
