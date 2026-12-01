'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { authService } from '@/lib/services/panel.service';

/** Entrada: lleva a la agenda de hoy del primer club del usuario. */
export default function Home() {
  const router = useRouter();
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me });
  const first = me.data?.clubs[0];
  useEffect(() => {
    if (first) router.replace(`/${first.id}/hoy`);
  }, [first, router]);

  if (me.data && !first) {
    return <p className="p-6">Tu usuario no tiene ningún club asignado todavía. Escribinos para configurarlo.</p>;
  }
  if (me.error) return <p className="p-6">{me.error.message}</p>;
  return <p className="p-6 text-muted-foreground">Cargando…</p>;
}
