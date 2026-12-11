'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Plus, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { InviteStaffSheet } from '@/components/club/invite-staff-sheet';
import { StaffLink } from '@/components/club/staff-link';
import { BreakableEmail } from '@/components/breakable-email';
import { Sheet } from '@/components/sheet';
import { Button, Card, SectionLabel, SkeletonLine } from '@/components/ui-pasto';
import { formatPhone } from '@/lib/format';
import { membersService } from '@/lib/services/panel.service';
import type { ClubMember, PasswordLink } from '@/lib/types/panel';

/** Tope de encargados por club (lo exige la API: STAFF_LIMIT). */
const MAX_STAFF = 10;

/** Equipo del club, solo para el dueño: suma encargados (manejan la agenda) y les quita el acceso. */
export function TeamSection({ clubId, clubName }: { clubId: string; clubName: string }) {
  const qc = useQueryClient();
  const members = useQuery({ queryKey: ['members', clubId], queryFn: () => membersService.list(clubId) });
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<ClubMember | null>(null);
  const [linkFor, setLinkFor] = useState<{ member: ClubMember; link: PasswordLink } | null>(null);
  const newLink = useMutation({
    mutationFn: (m: ClubMember) => membersService.newLink(clubId, m.id),
    onSuccess: (link, member) => setLinkFor({ member, link }),
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (m: ClubMember) => membersService.remove(clubId, m.id),
    onSuccess: (_, m) => {
      void qc.invalidateQueries({ queryKey: ['members', clubId] });
      toast.success(`${m.name} ya no puede entrar al panel`);
      setRemoving(null);
    },
  });
  // Se guarda al tocarlo: es un sí o no por persona, no hace falta un botón Guardar.
  const statsAccess = useMutation({
    mutationFn: ({ m, canSeeStats }: { m: ClubMember; canSeeStats: boolean }) =>
      membersService.update(clubId, m.id, { canSeeStats }),
    onSuccess: (updated) => {
      qc.setQueryData<ClubMember[]>(['members', clubId], (old) => old?.map((x) => (x.id === updated.id ? updated : x)));
      toast.success(
        updated.canSeeStats ? `${updated.name} ya puede ver el resumen` : `${updated.name} ya no ve el resumen`,
      );
    },
    onError: (e) => toast.error(e.message),
  });
  const list = members.data ?? [];
  const staffCount = list.filter((m) => m.role === 'staff').length;

  return (
    <>
      <SectionLabel>Equipo</SectionLabel>
      <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">
        Los encargados manejan la agenda y los turnos. Las canchas, los precios y los ajustes los cambiás solo vos. El
        resumen lo ven solo los que vos elijas.
      </p>
      {members.isLoading && (
        <Card className="flex flex-col gap-3 p-4" aria-busy="true">
          <span className="sr-only">Cargando…</span>
          <SkeletonLine className="h-5" barClassName="w-2/5" />
          <SkeletonLine className="h-4" barClassName="w-3/5" />
        </Card>
      )}
      {members.error && (
        <div role="alert" className="flex flex-col gap-2">
          <p>{members.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void members.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {list.length > 0 && (
        <Card className="divide-y">
          {list.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 p-4">
              <div className="min-w-0">
                <p className="font-bold break-words">
                  {m.name}{' '}
                  <span className="text-[13px] font-normal whitespace-nowrap text-muted-foreground">
                    · {m.role === 'owner' ? 'Todo el club' : 'Agenda y turnos'}
                  </span>
                </p>
                <p className="text-[13px] text-muted-foreground">
                  <BreakableEmail email={m.email} />
                  {/* El celular no se corta a la mitad: pasa entero a la línea de abajo. */}
                  {m.phone && <span className="whitespace-nowrap"> · {formatPhone(m.phone)}</span>}
                </p>
                {m.status === 'invited' && (
                  <p className="mt-1 text-[13px] font-semibold text-warning-foreground">
                    {m.role === 'staff'
                      ? 'Todavía no entró: tiene que elegir su contraseña con el link.'
                      : 'Todavía no entró.'}
                  </p>
                )}
              </div>
              {m.role === 'staff' && (
                <label className="flex min-h-11 items-start gap-3 py-1">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 accent-[var(--primary)]"
                    checked={m.canSeeStats}
                    disabled={statsAccess.isPending && statsAccess.variables?.m.id === m.id}
                    onChange={(e) => statsAccess.mutate({ m, canSeeStats: e.target.checked })}
                  />
                  <span>
                    Puede ver el resumen
                    <span className="block text-[13px] text-muted-foreground">
                      Ocupación, ingresos y faltazos del club.
                    </span>
                  </span>
                </label>
              )}
              {m.role === 'staff' && (
                <div className="flex flex-wrap gap-2">
                  {m.status === 'invited' && (
                    <Button variant="ghost" size="md" disabled={newLink.isPending} onClick={() => newLink.mutate(m)}>
                      <Link2 aria-hidden /> Link nuevo
                      <span className="sr-only"> para {m.name}</span>
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="md"
                    className="text-destructive"
                    onClick={() => {
                      remove.reset(); // el error de quitar a otro no tiene que aparecer acá
                      setRemoving(m);
                    }}
                  >
                    <UserMinus aria-hidden /> Quitar
                    <span className="sr-only"> a {m.name}</span>
                  </Button>
                </div>
              )}
            </div>
          ))}
        </Card>
      )}
      {members.isSuccess &&
        (staffCount < MAX_STAFF ? (
          <Button variant="ghost" className="mt-3" onClick={() => setInviting(true)}>
            <Plus aria-hidden /> Sumar encargado
          </Button>
        ) : (
          <p className="mt-3 text-[13px] text-muted-foreground">
            Ya tenés {MAX_STAFF} encargados. Quitá uno para sumar otro.
          </p>
        ))}

      {inviting && <InviteStaffSheet clubId={clubId} clubName={clubName} onClose={() => setInviting(false)} />}
      {linkFor && (
        <Sheet title="Link nuevo" onClose={() => setLinkFor(null)}>
          <StaffLink member={linkFor.member} link={linkFor.link} clubName={clubName} onDone={() => setLinkFor(null)} />
        </Sheet>
      )}
      {removing && (
        <Sheet title={`¿Quitar a ${removing.name}?`} onClose={() => !remove.isPending && setRemoving(null)}>
          <div className="flex flex-col gap-3">
            <p>
              Deja de poder entrar al panel de {clubName} en el momento.{' '}
              {/* Si ya eligió contraseña, la cuenta queda y la API no deja volver a sumar ese email desde el panel. */}
              {removing.status === 'invited'
                ? 'Si lo necesitás, lo podés volver a sumar.'
                : 'Para volver a sumarlo, escribinos por WhatsApp.'}
            </p>
            {remove.error && (
              <p
                role="alert"
                className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
              >
                {remove.error.message}
              </p>
            )}
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(removing)}>
              {remove.isPending ? 'Quitando…' : `Quitar a ${removing.name}`}
            </Button>
            <Button variant="ghost" disabled={remove.isPending} onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
