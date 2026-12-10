'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AgendaPageSkeleton } from '@/components/agenda/agenda-skeleton';
import { SupportLink } from '@/components/support-link';
import { lastClub, pickClub } from '@/lib/last-club';
import { authService } from '@/lib/services/panel.service';

/** Entrada: la agenda de hoy del único club, o del último usado. Con varios y ninguno guardado, a elegir. */
export default function Home() {
  const router = useRouter();
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me });
  const clubs = me.data?.clubs;
  useEffect(() => {
    if (!clubs?.length) return;
    const id = pickClub(clubs, lastClub());
    router.replace(id ? `/${id}/hoy` : '/clubes');
  }, [clubs, router]);

  if (clubs && clubs.length === 0) {
    return (
      <p className="p-6">
        Tu usuario no tiene ningún club asignado todavía.{' '}
        <SupportLink message="Hola, entré al panel de Pelota Ya y mi usuario no tiene ningún club asignado.">
          Escribinos
        </SupportLink>{' '}
        para configurarlo.
      </p>
    );
  }
  if (me.error) return <p className="p-6">{me.error.message}</p>;
  // Entra a la agenda: mientras tanto, su forma.
  return <AgendaPageSkeleton />;
}
