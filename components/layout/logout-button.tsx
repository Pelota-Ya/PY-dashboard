'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { goToLogin } from '@/lib/api-client';
import { authService } from '@/lib/services/panel.service';
import { cn } from '@/lib/utils';

/**
 * Cierra la sesión: la API borra la cookie httpOnly y acá se descarta todo lo cacheado del club,
 * para que otra persona que use el mismo celular no vea la agenda anterior.
 * Navegación completa (no router.replace) para que no quede nada en memoria.
 */
export function LogoutButton({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: authService.logout,
    onSuccess: () => {
      // Primero se marca la salida: un refresco de 30 s que vuelva 401 no la cambia por "Tu sesión venció".
      goToLogin('/login');
      queryClient.clear();
    },
    onError: (e) => toast.error(`No pudimos cerrar la sesión. ${e.message}`),
  });

  return (
    <button
      type="button"
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
      className={cn('flex min-h-11 items-center gap-2.5 rounded-xl px-3 font-semibold disabled:opacity-50', className)}
    >
      <LogOut className="size-5" aria-hidden />
      {logout.isPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
    </button>
  );
}
