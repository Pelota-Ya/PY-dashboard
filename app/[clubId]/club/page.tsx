'use client';

import { useQuery } from '@tanstack/react-query';
import { use } from 'react';
import { WebBookingsSettings } from '@/components/club/web-bookings-settings';
import { ClubSwitch } from '@/components/layout/club-switch';
import { LogoutButton } from '@/components/layout/logout-button';
import { Card, SectionLabel } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { formatPrice } from '@/lib/format';
import { clubService } from '@/lib/services/panel.service';

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const hhmm = (m: number) =>
  `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Canchas y franjas en modo lectura. Editar llega en la próxima etapa del MVP (falta el ABM en la API). */
export default function ClubPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const me = useClubRole(clubId);

  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <ClubSwitch name={club.data?.name ?? ''} className="text-[13px] text-muted-foreground" />
      <h1 className="text-[28px] font-bold">Tu club</h1>
      {club.data && (
        <Card className="mt-3 p-4">
          <p className="text-[13px] text-muted-foreground">Link para WhatsApp</p>
          <p className="font-bold break-all">canchaya.com.ar/{club.data.slug}</p>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Cancelación online hasta {club.data.cancellationHours} h antes.
          </p>
        </Card>
      )}
      {club.data && !me.isLoading && (
        <>
          <SectionLabel>Freno a reservas falsas</SectionLabel>
          {me.error ? (
            <p role="alert" className="text-sm">
              No pudimos cargar tus permisos: {me.error.message}
            </p>
          ) : (
            <WebBookingsSettings clubId={clubId} settings={club.data.webBookings} role={me.role} />
          )}
        </>
      )}
      <SectionLabel>Canchas y precios</SectionLabel>
      {courts.isLoading && <p className="text-muted-foreground">Cargando…</p>}
      {courts.error && <p role="alert">{courts.error.message}</p>}
      <div className="flex flex-col gap-3">
        {courts.data?.map((c) => (
          <Card key={c.id} className="p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{c.name}</h2>
              <span className="text-[13px] text-muted-foreground">
                {c.slotMinutes} min{c.active ? '' : ' · inactiva'}
              </span>
            </div>
            {c.description && <p className="text-[13px] text-muted-foreground">{c.description}</p>}
            <ul className="mt-2 flex flex-col divide-y text-sm">
              {c.priceRules.map((r) => (
                <li key={r.id} className="flex justify-between py-1.5 tabular-nums">
                  <span>
                    {DAYS[r.dayOfWeek]} · {hhmm(r.startMinute)}–{hhmm(r.endMinute)}
                  </span>
                  <b>{formatPrice(r.price)}</b>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted-foreground">
        Para cambiar canchas o precios, escribinos (la edición llega pronto).
      </p>
      <SectionLabel>Tu cuenta</SectionLabel>
      <Card className="p-1">
        <LogoutButton className="w-full text-destructive hover:bg-muted" />
      </Card>
    </main>
  );
}
