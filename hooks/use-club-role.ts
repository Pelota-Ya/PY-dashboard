'use client';

import { useQuery } from '@tanstack/react-query';
import { authService } from '@/lib/services/panel.service';
import type { ClubRole } from '@/lib/types/panel';

/**
 * Rol del usuario en este club, para ocultar lo que no puede hacer.
 * La UI no es seguridad: la API vuelve a chequear el rol en cada acción.
 */
export function useClubRole(clubId: string): { role: ClubRole | null; isLoading: boolean; error: Error | null } {
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me, staleTime: 5 * 60_000 });
  return { role: me.data?.clubs.find((c) => c.id === clubId)?.role ?? null, isLoading: me.isLoading, error: me.error };
}
