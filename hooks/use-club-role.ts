'use client';

import { useQuery } from '@tanstack/react-query';
import { authService } from '@/lib/services/panel.service';
import type { ClubRole } from '@/lib/types/panel';

/**
 * Rol del usuario en este club, para ocultar lo que no puede hacer.
 * La UI no es seguridad: la API vuelve a chequear el rol en cada acción.
 */
export function useClubRole(clubId: string): {
  role: ClubRole | null;
  /** Ve el Resumen: el dueño siempre, un encargado si el dueño le dio acceso. */
  canSeeStats: boolean;
  isLoading: boolean;
  /** Todavía no hay datos del usuario (cargando o en pausa sin red). */
  isPending: boolean;
  error: Error | null;
} {
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me, staleTime: 5 * 60_000 });
  const club = me.data?.clubs.find((c) => c.id === clubId);
  return { role: club?.role ?? null, canSeeStats: !!club?.canSeeStats, isLoading: me.isLoading, isPending: me.isPending, error: me.error };
}
