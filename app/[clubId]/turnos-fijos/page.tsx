import { ComingSoon } from '@/components/coming-soon';

// Los turnos fijos ya funcionan en la API (job diario que agenda las próximas 4 semanas). Falta la pantalla de alta y gestión.
export default function TurnosFijosPage() {
  return (
    <ComingSoon
      title="Turnos fijos"
      items={[
        'Lista por día de la semana ("martes 21:00 · Cancha 1 · Los del laburo")',
        'Alta con vista previa de las próximas 4 fechas y sus choques',
        'Saltear una fecha, pausar por vacaciones o dar de baja',
        'Resolver conflictos con bloqueos o reservas',
      ]}
    />
  );
}
