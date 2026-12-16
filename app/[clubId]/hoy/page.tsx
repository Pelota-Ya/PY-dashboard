import { AgendaPage } from '@/components/agenda/agenda-page';

// Sin <Suspense> propio: la ruta se arma en cada pedido (useSearchParams no lo exige) y un límite acá hace que esta
// parte se hidrate después del layout, cuando el club ya puede estar en la caché: el HTML no coincide (error #418).
export default async function HoyPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = await params;
  return <AgendaPage clubId={clubId} />;
}
