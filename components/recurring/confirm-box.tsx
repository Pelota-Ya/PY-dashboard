'use client';

import { Button } from '@/components/ui-pasto';
import { useReveal } from '@/hooks/use-reveal';

/** Confirmación que aparece en lugar del botón de una acción que cancela turnos. El foco va a "No, volver". */
export function ConfirmBox({
  title,
  detail,
  confirmLabel,
  pending,
  onConfirm,
  onCancel,
}: {
  title: string;
  detail: string;
  confirmLabel: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { box, safe } = useReveal(true);
  return (
    <div ref={box} className="mt-3 scroll-mb-6 rounded-[var(--radius)] border border-destructive/30 p-3.5">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button size="md" variant="danger" disabled={pending} onClick={onConfirm}>
          {pending ? 'Un momento…' : confirmLabel}
        </Button>
        <Button ref={safe} size="md" variant="ghost" onClick={onCancel}>
          No, volver
        </Button>
      </div>
    </div>
  );
}
