import { useQuery } from '@tanstack/react-query';
import { useClubRole } from '@/hooks/use-club-role';
import { planService } from '@/lib/services/panel.service';

/** Plan del club en Pelota Ya. Solo lo pide el dueño: a un encargado la API le contesta 403. */
export function usePlan(clubId: string) {
  const access = useClubRole(clubId);
  const plan = useQuery({
    queryKey: ['plan', clubId],
    queryFn: () => planService.get(clubId),
    enabled: access.role === 'owner',
  });
  return { access, plan };
}
