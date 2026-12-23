'use client';

import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { use } from 'react';
import { ClubLinkSkeleton, CourtsSkeleton, WebBookingsSkeleton } from '@/components/club/club-skeleton';
import { AutoStartSection } from '@/components/club/auto-start-section';
import { ClubImagesSection } from '@/components/club/club-images-section';
import { CourtsSection } from '@/components/club/courts-section';
import { TeamSection } from '@/components/club/team-section';
import { WebBookingsSettings } from '@/components/club/web-bookings-settings';
import { LogoutButton } from '@/components/layout/logout-button';
import { ButtonLink, Card, SectionLabel } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { clubService } from '@/lib/services/panel.service';

/** Datos del club, sus fotos (logo, banner y complejo), cronómetros por cancha, freno a reservas falsas, canchas y precios (el dueño los edita), equipo (solo el dueño) y la cuenta. */
export default function ClubPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  const me = useClubRole(clubId);

  return (
    <main className="mx-auto max-w-3xl px-5 pt-3 md:pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="text-[28px] font-bold">Tu club</h1>
      {club.isLoading && <ClubLinkSkeleton />}
      {club.data && (
        <Card className="mt-3 p-4">
          <p className="text-[13px] text-muted-foreground">Link para WhatsApp</p>
          <p className="font-bold break-all">pelotaya.com.ar/{club.data.slug}</p>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Cancelación online hasta {club.data.cancellationHours} h antes.
          </p>
        </Card>
      )}
      {club.data && !me.isLoading && <ClubImagesSection clubId={clubId} clubName={club.data.name} role={me.role} />}
      <AutoStartSection clubId={clubId} role={me.role} roleLoading={me.isLoading} />
      {club.data && !me.isLoading && (
        <>
          <SectionLabel>Reservas por la web</SectionLabel>
          {me.error ? (
            <p role="alert" className="text-sm">
              No pudimos cargar tus permisos: {me.error.message}
            </p>
          ) : (
            <WebBookingsSettings clubId={clubId} settings={club.data.webBookings} role={me.role} />
          )}
        </>
      )}
      {(club.isLoading || me.isLoading) && (
        <>
          <SectionLabel>Reservas por la web</SectionLabel>
          <WebBookingsSkeleton />
        </>
      )}
      {me.isLoading ? (
        <>
          <SectionLabel>Canchas y precios</SectionLabel>
          <CourtsSkeleton />
        </>
      ) : (
        <CourtsSection clubId={clubId} role={me.role} />
      )}
      {club.data && me.role === 'owner' && <TeamSection clubId={clubId} clubName={club.data.name} />}
      {me.role === 'owner' && (
        <>
          <SectionLabel>Pelota Ya</SectionLabel>
          <ButtonLink href={`/${clubId}/plan`} variant="ghost" size="md" className="w-full">
            <CreditCard aria-hidden /> Mi plan: vencimiento y cómo pagar
          </ButtonLink>
        </>
      )}
      <SectionLabel>Tu cuenta</SectionLabel>
      <Card className="p-1">
        <LogoutButton className="w-full text-destructive hover:bg-muted" />
      </Card>
    </main>
  );
}
