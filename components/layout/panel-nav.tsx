'use client';

import { BarChart3, CalendarDays, CreditCard, Repeat, Settings, Timer, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ClubSwitch } from '@/components/layout/club-switch';
import { LinkPending } from '@/components/layout/link-pending';
import { LogoutButton } from '@/components/layout/logout-button';
import { SkeletonText } from '@/components/ui-pasto';
import { useClubRole } from '@/hooks/use-club-role';
import { cn } from '@/lib/utils';

// `short`: el nombre en las tabs del celular, donde el largo no entra. `desktop`: solo en el sidebar (en el celular no
// entra otra tab; "Mi plan" se abre desde Club y desde el aviso de vencimiento).
const ITEMS: { path: string; label: string; short?: string; icon: LucideIcon; desktop?: boolean }[] = [
  { path: 'hoy', label: 'Agenda', icon: CalendarDays },
  { path: 'cronometros', label: 'Cronómetros', short: 'Crono', icon: Timer },
  { path: 'turnos-fijos', label: 'Turnos fijos', short: 'Fijos', icon: Repeat },
  { path: 'resumen', label: 'Resumen', icon: BarChart3 },
  { path: 'clientes', label: 'Clientes', icon: Users },
  { path: 'club', label: 'Club', icon: Settings },
  { path: 'plan', label: 'Mi plan', icon: CreditCard, desktop: true },
];

/** Tabs abajo en el celular (zona del pulgar) y sidebar en desktop, como en el diseño Pasto. */
export function PanelNav({ clubId, clubName }: { clubId: string; clubName: string | undefined }) {
  const pathname = usePathname();
  // La sección tocada se marca mientras el server contesta; al llegar manda la URL.
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const isCurrent = (p: string) => pathname.startsWith(`/${clubId}/${p}`);
  const isActive = (p: string) => (pendingPath ? p === pendingPath : isCurrent(p));
  // El Resumen tiene la plata del club: solo aparece para quien puede verlo. Mientras llega el rol guarda su lugar,
  // así Clientes y Club no se corren cuando aparece.
  const { role, canSeeStats, isPending: roleLoading } = useClubRole(clubId);
  // "Mi plan" va último y solo para el dueño: aparecer tarde no corre a nadie.
  const items = ITEMS.filter(
    (i) => (i.path !== 'resumen' || canSeeStats || roleLoading) && (i.path !== 'plan' || role === 'owner'),
  );
  const isPlaceholder = (p: string) => p === 'resumen' && roleLoading;
  return (
    <>
      {/* Fija al alto de la pantalla: con una agenda larga, "Cerrar sesión" quedaba al final de la página. */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-1 overflow-y-auto bg-surface-dark p-4 text-[#dde6df] md:flex">
        <ClubSwitch
          name={clubName}
          className="mb-3 px-2 font-[family-name:var(--font-display)] text-xl leading-tight font-bold text-white"
        />
        {items.map(({ path, label, icon: Icon }) =>
          isPlaceholder(path) ? (
            <div key={path} aria-hidden className="flex items-center gap-2.5 px-3 py-2.5 opacity-40">
              <Icon className="size-5" />
              <span>
                <SkeletonText className="w-20" />
              </span>
            </div>
          ) : (
            <Link
              key={path}
              href={`/${clubId}/${path}`}
              aria-current={isCurrent(path) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-semibold transition-colors duration-150',
                isActive(path) && 'bg-primary text-primary-foreground',
              )}
            >
              <Icon className="size-5" aria-hidden /> {label}
              <LinkPending id={path} setPending={setPendingPath} />
            </Link>
          ),
        )}
        <LogoutButton className="mt-auto hover:bg-white/10" />
      </aside>
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-card pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {items
          .filter((i) => !i.desktop)
          .map(({ path, label, short, icon: Icon }) =>
            isPlaceholder(path) ? (
              <div
                key={path}
                aria-hidden
                className="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-[11px] text-muted-foreground"
              >
                <span className="grid h-8 w-full max-w-14 place-items-center opacity-40">
                  <Icon className="size-5" />
                </span>
                <span>
                  <SkeletonText className="w-10" />
                </span>
              </div>
            ) : (
              <Link
                key={path}
                href={`/${clubId}/${path}`}
                aria-current={isCurrent(path) ? 'page' : undefined}
                className={cn(
                  'group flex min-w-0 flex-1 flex-col items-center gap-0.5 text-[11px] font-semibold transition-colors duration-150',
                  isActive(path) ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid h-8 w-full max-w-14 place-items-center rounded-full transition duration-150 group-active:scale-[0.97]',
                    isActive(path) && 'bg-secondary',
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                {short ?? label}
                <LinkPending id={path} setPending={setPendingPath} />
              </Link>
            ),
          )}
      </nav>
    </>
  );
}
