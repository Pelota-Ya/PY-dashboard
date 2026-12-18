'use client';

import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ChargeBox } from '@/components/payments/charge-box';
import { OtherAmountForm } from '@/components/payments/other-amount-form';
import { Sheet } from '@/components/sheet';
import { Button, press } from '@/components/ui-pasto';
import { formatDayShort, formatPrice, formatTime, localDate } from '@/lib/format';
import { playersText } from '@/lib/payments';
import type { PanelBooking, PendingPayments } from '@/lib/types/panel';
import { cn } from '@/lib/utils';

/**
 * Lo que falta cobrar: los turnos terminados de hoy y los de días anteriores. Al entrar hay uno abierto para cobrar (el
 * que vino elegido, o el primero). En el celular se abre en su lugar; en la compu (`desktop`), en una columna al lado.
 */
export function PendingPaymentsList({
  clubId,
  data,
  courtName,
  timezone,
  desktop,
  initialId,
}: {
  clubId: string;
  data: PendingPayments;
  courtName: (courtId: string) => string;
  timezone: string;
  desktop: boolean;
  initialId: string | null;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const all = [...data.today.items, ...data.earlier.items];
  // Queda fijo: la lista se refresca sola, y si se abriera otro turno el toque en "Efectivo" le cobraría a otro cliente.
  const [pickedId, setPickedId] = useState(() => initialId ?? all[0]?.id ?? null);
  // Solo al tocar una fila: al entrar, el foco no se mueve.
  const [touched, setTouched] = useState(false);
  const [otherId, setOtherId] = useState<string | null>(null);

  // Al cobrarse del todo sale de la lista: no se abre otro hasta que lo toquen.
  const selected = all.find((b) => b.id === pickedId);
  const other = !!selected && otherId === selected.id;
  // El botón que se tocó ya no está: el foco queda en la lista y no se pierde.
  const gone = touched && !selected;
  useEffect(() => {
    if (gone) listRef.current?.focus({ preventScroll: true });
  }, [gone]);
  if (all.length === 0) return <AllPaid />;

  const pick = (id: string) => {
    setPickedId(id);
    setTouched(true);
    setOtherId(null);
  };
  const charge = selected && (
    <ChargeBox
      key={`${selected.id}-${selected.playersLeft}-${selected.dueAmount}`}
      clubId={clubId}
      booking={selected}
      chips={desktop}
      onOther={() => setOtherId(selected.id)}
    />
  );
  const otherForm = selected && (
    <OtherAmountForm key={selected.id} clubId={clubId} booking={selected} onDone={() => setOtherId(null)} />
  );
  const head = selected && (
    <OpenHead
      key={selected.id}
      booking={selected}
      earlier={data.earlier.items.includes(selected)}
      courtName={courtName}
      timezone={timezone}
      focus={touched}
    />
  );

  const row = (b: PanelBooking, earlier: boolean) => {
    const isSelected = b.id === selected?.id;
    if (isSelected && !desktop) {
      return (
        <li key={b.id} className="rounded-[var(--radius)] border-[1.5px] border-primary bg-card p-3.5">
          {head}
          <div className="mt-3">{charge}</div>
        </li>
      );
    }
    return (
      <li
        key={b.id}
        className={cn(
          'rounded-[var(--radius)] border bg-card',
          isSelected && 'border-primary bg-secondary text-secondary-foreground',
        )}
      >
        <button
          type="button"
          aria-current={isSelected || undefined}
          onClick={() => pick(b.id)}
          className={cn('flex min-h-14 w-full items-center gap-2 px-3 py-2 text-left', press)}
        >
          <span className="min-w-0 flex-1">
            <b className="block truncate">{b.customer?.name ?? 'Sin nombre'}</b>
            <span className="block text-[13px] text-foreground/80 tabular-nums">
              {earlier && `${formatDayShort(localDate(b.startsAt, timezone))} · `}
              {courtName(b.courtId)}
              {!earlier && ` · ${formatTime(b.startsAt, timezone)}`} · {b.paidPlayers} de {b.players}
            </span>
          </span>
          <b className="tabular-nums">{formatPrice(b.dueAmount)}</b>
          {!isSelected && (
            <span className="rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground">
              Cobrar
            </span>
          )}
        </button>
      </li>
    );
  };

  const group = (label: string, g: PendingPayments['today'], earlier: boolean) =>
    g.count > 0 && (
      <section aria-label={label} className="not-first:mt-5">
        <h3 className="mb-2 flex items-baseline justify-between text-sm font-bold">
          {label} <span className="tabular-nums">{formatPrice(g.total)}</span>
        </h3>
        <ul className="grid grid-cols-1 gap-2">{g.items.map((b) => row(b, earlier))}</ul>
        {g.count > g.items.length && (
          <p className="mt-2 text-sm text-muted-foreground">
            Ves los {g.items.length} más recientes. Al cobrarlos aparecen los demás.
          </p>
        )}
      </section>
    );
  const list = (
    <div ref={listRef} tabIndex={-1} className="outline-none">
      {group('Hoy', data.today, false)}
      {group('Días anteriores', data.earlier, true)}
    </div>
  );

  if (desktop) {
    return (
      <div className="grid grid-cols-2 items-start gap-5">
        {list}
        <section aria-label="Cobrar el turno" className="sticky top-0 rounded-[var(--radius)] border p-4">
          {!selected ? (
            <p className="py-6 text-center text-muted-foreground">Elegí un turno de la lista para cobrarlo.</p>
          ) : other ? (
            <>
              <h3 className="text-lg font-bold">Anotar otro monto</h3>
              {otherForm}
              <Button variant="ghost" size="md" className="mt-2 w-full" onClick={() => setOtherId(null)}>
                Volver
              </Button>
            </>
          ) : (
            <>
              {head}
              <div className="mt-4">{charge}</div>
            </>
          )}
        </section>
      </div>
    );
  }
  return (
    <>
      {list}
      {other && (
        <Sheet title="Anotar otro monto" onClose={() => setOtherId(null)}>
          {otherForm}
        </Sheet>
      )}
    </>
  );
}

/** De quién es y cuánto falta. Al elegirlo toma el foco: el botón "Cobrar" que se tocó ya no está. */
function OpenHead({
  booking: b,
  earlier,
  courtName,
  timezone,
  focus,
}: {
  booking: PanelBooking;
  /** De otro día: se dice cuál. Un turno fijo que debe dos semanas se ve igual en las dos. */
  earlier: boolean;
  courtName: (courtId: string) => string;
  timezone: string;
  focus: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div ref={ref} tabIndex={-1} className="flex items-start justify-between gap-3 outline-none">
      <div className="min-w-0">
        <b className="block text-[17px] leading-tight break-words">{b.customer?.name ?? 'Sin nombre'}</b>
        <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">
          {earlier && `${formatDayShort(localDate(b.startsAt, timezone))} · `}
          {courtName(b.courtId)} · {formatTime(b.startsAt, timezone)} · {playersText(b.players)}
        </p>
      </div>
      <b className="font-[family-name:var(--font-display)] text-[30px] leading-none tabular-nums">
        <span className="sr-only">Faltan </span>
        {formatPrice(b.dueAmount)}
      </b>
    </div>
  );
}

function AllPaid() {
  return (
    <div role="status" className="grid justify-items-center px-4 py-12 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-secondary text-primary">
        <Check className="size-8" aria-hidden />
      </span>
      <b className="mt-4 text-lg">Está todo cobrado</b>
      <p className="mt-1 text-muted-foreground">Cuando un turno termine sin pagar, lo vas a ver acá.</p>
    </div>
  );
}
