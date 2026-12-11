import type { delta } from '@/lib/stats';
import { cn } from '@/lib/utils';

const TONE = { good: 'text-primary', bad: 'text-destructive', same: 'text-muted-foreground' } as const;

/** "▲ 2 pts vs octubre": la flecha y el color dicen si mejoró; el lector de pantalla oye "Subió 2 pts". */
export function Delta({ d, vs }: { d: ReturnType<typeof delta>; vs?: string }) {
  if (!d) return <span className="text-[13px] text-muted-foreground">Sin datos para comparar</span>;
  const arrow = d.value > 0 ? '▲' : d.value < 0 ? '▼' : '=';
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-1 text-[13px] font-bold', TONE[d.tone])}>
      <span aria-hidden>{arrow}</span>
      <span className="sr-only">{d.value > 0 ? 'Subió' : d.value < 0 ? 'Bajó' : ''}</span>
      {d.text}
      {vs && <span className="font-medium text-muted-foreground">vs {vs}</span>}
    </span>
  );
}
