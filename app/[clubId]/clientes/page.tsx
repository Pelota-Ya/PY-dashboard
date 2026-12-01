import { ComingSoon } from '@/components/coming-soon';

export default function ClientesPage() {
  return (
    <ComingSoon
      title="Clientes"
      items={[
        'Buscar por nombre o celular',
        'Historial de turnos y faltazos de cada jugador',
        'Llamar o escribir por WhatsApp con un toque',
      ]}
    />
  );
}
