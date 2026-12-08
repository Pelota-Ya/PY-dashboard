/** Aviso arriba del formulario cuando se recuperó un borrador. */
export function DraftNotice({ onDiscard }: { onDiscard: () => void }) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-primary/30 bg-secondary py-1 pr-1 pl-3 text-sm"
    >
      <span>Seguís con lo que estabas cargando.</span>
      <button
        type="button"
        onClick={onDiscard}
        className="h-11 shrink-0 rounded-[var(--radius)] px-3 font-semibold text-primary hover:bg-primary/10 focus-visible:ring-4 focus-visible:ring-ring/25"
      >
        Descartar
      </button>
    </div>
  );
}
