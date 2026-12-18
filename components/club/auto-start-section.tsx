'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sheet } from '@/components/sheet';
import { Button, Card, SectionLabel, Skeleton, SkeletonLine } from '@/components/ui-pasto';
import { useDayAgenda } from '@/hooks/use-day-agenda';
import { plural } from '@/lib/agenda';
import { SPORTS } from '@/lib/schemas/court';
import { clubService } from '@/lib/services/panel.service';
import { autoStarted } from '@/lib/turn-timer';
import type { ClubRole, PanelCourt } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/** Cómo empieza el contador en cada cancha: solo, a la hora reservada, o a mano. Lo cambia el dueño. */
export function AutoStartSection({
  clubId,
  role,
  roleLoading,
}: {
  clubId: string;
  role: ClubRole | null;
  roleLoading: boolean;
}) {
  const courts = useQuery({ queryKey: ['courts', clubId], queryFn: () => clubService.courts(clubId) });
  const list = courts.data;
  // Sin canchas, o si no cargaron, lo dice (y ofrece reintentar) "Canchas y precios", que usa los mismos datos.
  if (list ? !list.length : courts.error) return null;

  return (
    <section aria-labelledby="auto-start-title">
      <SectionLabel id="auto-start-title">Cronómetros</SectionLabel>
      {(courts.isLoading || (list && roleLoading)) && <AutoStartSkeleton />}
      {list && !roleLoading && (
        <>
          <p className="mb-2 text-sm text-muted-foreground">
            En &ldquo;Solo&rdquo;, el contador empieza y termina a la hora del turno. En &ldquo;A mano&rdquo;, cuando
            tocan &ldquo;Empezó&rdquo;.
          </p>
          {role === 'owner' ? <Editor clubId={clubId} courts={list} /> : <ReadOnly courts={list} />}
        </>
      )}
    </section>
  );
}

function CourtName({ court: c }: { court: PanelCourt }) {
  return (
    <div className="min-w-0">
      <p className="font-bold break-words">{c.name}</p>
      <p className="text-[13px] text-muted-foreground">{SPORTS[c.sportCode] ?? c.sportCode}</p>
    </div>
  );
}

function ReadOnly({ courts }: { courts: PanelCourt[] }) {
  return (
    <>
      <Card className="divide-y px-4">
        {courts.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 py-3">
            <CourtName court={c} />
            <p className="shrink-0 font-semibold">{c.autoStart ? 'Solo' : 'A mano'}</p>
          </div>
        ))}
      </Card>
      <p className="mt-2 text-[13px] text-muted-foreground">Lo cambia el dueño del club.</p>
    </>
  );
}

type Change = { ids: string[]; autoStart: boolean; undo?: boolean };

function Editor({ clubId, courts }: { clubId: string; courts: PanelCourt[] }) {
  const qc = useQueryClient();
  const { agenda } = useDayAgenda(clubId, null, { followLastNight: true });
  // Pasar a mano con turnos que arrancaron solos: antes se avisa que vuelven a esperar.
  const [asking, setAsking] = useState<(Change & { turns: number; names: string[] }) | null>(null);
  const busy = useRef(false);
  const save = useMutation({
    mutationFn: (c: Change) => clubService.setAutoStart(clubId, c.ids, c.autoStart),
    onSuccess: (saved, c) => {
      qc.setQueryData(['courts', clubId], saved);
      void qc.invalidateQueries({ queryKey: ['agenda', clubId] });
      const name = c.ids.length === 1 && saved.find((x) => x.id === c.ids[0])?.name;
      toast.success(
        c.undo
          ? 'Listo, quedó como estaba'
          : `${name || 'Las canchas'}: el contador empieza ${c.autoStart ? 'solo' : 'a mano'}`,
        {
          id: 'auto-start',
          toasterId: 'bottom',
          // Solo se mandan las que cambiaron: deshacer es volverlas al otro valor.
          action: c.undo
            ? undefined
            : { label: 'Deshacer', onClick: () => change({ ids: c.ids, autoStart: !c.autoStart, undo: true }) },
        },
      );
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => {
      busy.current = false;
      setAsking(null);
    },
  });

  // Doble toque rápido: un cambio por vez.
  const change = (c: Change) => {
    if (busy.current) return;
    busy.current = true;
    save.mutate(c);
  };

  const request = (targets: PanelCourt[], autoStart: boolean) => {
    const changed = targets.filter((c) => c.autoStart !== autoStart);
    if (!changed.length || busy.current) return;
    const ids = changed.map((c) => c.id);
    const now = new Date();
    const running = autoStart
      ? []
      : (agenda.data?.bookings ?? []).filter((b) => ids.includes(b.courtId) && autoStarted(b, true, now));
    // Si la agenda no cargó no se sabe si hay turnos en curso: se pregunta igual.
    const unknown = !autoStart && !agenda.data;
    if (!running.length && !unknown) return change({ ids, autoStart });
    const names = changed.filter((c) => unknown || running.some((b) => b.courtId === c.id)).map((c) => c.name);
    setAsking({ ids, autoStart, turns: running.length, names });
  };

  // Mientras guarda ya se ve lo elegido; si falla, vuelve solo.
  const shown = (c: PanelCourt) =>
    save.isPending && save.variables.ids.includes(c.id) ? save.variables.autoStart : c.autoStart;

  return (
    <>
      <Card className="divide-y px-4">
        {courts.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 py-3">
            <CourtName court={c} />
            <div
              role="radiogroup"
              aria-label={`Cómo empieza el contador en ${c.name}`}
              className="grid w-44 shrink-0 grid-cols-2 rounded-[14px] bg-muted p-1"
            >
              {[true, false].map((auto) => (
                <label
                  key={String(auto)}
                  className={cn(
                    'relative flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                    shown(c) === auto ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground',
                  )}
                >
                  <input
                    type="radio"
                    name={`auto-start-${c.id}`}
                    className="sr-only"
                    checked={shown(c) === auto}
                    onChange={() => request([c], auto)}
                  />
                  {auto ? 'Solo' : 'A mano'}
                </label>
              ))}
            </div>
          </div>
        ))}
      </Card>
      {courts.length > 1 && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button variant="ghost" size="md" onClick={() => request(courts, true)}>
            Todas solas
          </Button>
          <Button variant="ghost" size="md" onClick={() => request(courts, false)}>
            Todas a mano
          </Button>
        </div>
      )}
      {asking && (
        <Sheet title="¿Pasar a mano?" onClose={() => setAsking(null)}>
          <p className="font-semibold">
            {asking.turns
              ? `Hay ${asking.turns} ${plural(asking.turns, 'turno que arrancó solo', 'turnos que arrancaron solos')}`
              : 'No pudimos ver si hay turnos en curso'}
          </p>
          <p className="mt-1 text-muted-foreground">
            {new Intl.ListFormat('es').format(asking.names)}: el contador vuelve a esperar a que toques
            &ldquo;Empezó&rdquo;. Los turnos que marcaste a mano siguen igual.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button disabled={save.isPending} onClick={() => change(asking)}>
              {save.isPending ? 'Guardando…' : 'Sí, pasar a mano'}
            </Button>
            <Button variant="ghost" onClick={() => setAsking(null)}>
              No, dejar solo
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
}

function AutoStartSkeleton() {
  return (
    <Card className="divide-y px-4">
      <p role="status" className="sr-only">
        Cargando los cronómetros…
      </p>
      {[0, 1].map((i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-3">
          <div>
            <SkeletonLine className="h-6 w-24" />
            <SkeletonLine className="w-16" />
          </div>
          <Skeleton className="h-13 w-44 shrink-0 rounded-[14px]" />
        </div>
      ))}
    </Card>
  );
}
