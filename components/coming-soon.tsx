import { Card } from '@/components/ui-pasto';

/** Sección del MVP todavía sin construir: dice qué va a tener. Se reemplaza al implementarla. */
export function ComingSoon({ title, items }: { title: string; items: string[] }) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="text-[28px] font-bold">{title}</h1>
      <Card className="mt-4 p-4">
        <p className="text-sm font-bold tracking-[0.08em] text-muted-foreground uppercase">Próximamente</p>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5">
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
