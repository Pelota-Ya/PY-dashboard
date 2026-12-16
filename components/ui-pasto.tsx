import { cva, type VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Respuesta al tocar: se achica apenas y vuelve (150 ms). */
export const press = 'transition duration-150 active:scale-[0.97]';

/** Botón del design system Pasto (54px de alto el principal). */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-[var(--radius)] font-bold transition duration-150 outline-none active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        accent: 'bg-accent text-accent-foreground hover:brightness-95',
        ghost: 'border-[1.5px] border-border bg-transparent text-foreground hover:bg-muted',
        ghostOnPrimary: 'border-[1.5px] border-white/35 bg-transparent text-white hover:bg-white/10',
        danger: 'bg-destructive text-destructive-foreground hover:brightness-95',
      },
      size: { lg: 'h-[54px] w-full px-5 text-[17px]', md: 'h-11 px-4 text-[15px]' },
    },
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
);

/** Campo de texto o select del panel (48px, borde que se marca al enfocar). */
export const inputClass =
  'h-12 w-full rounded-[var(--radius)] border-[1.5px] bg-card px-3.5 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 aria-[invalid=true]:border-destructive';

type BtnVariants = VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: React.ComponentProps<'button'> & BtnVariants) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function ButtonLink({ className, variant, size, ...props }: React.ComponentProps<typeof Link> & BtnVariants) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

/** Píldora: deportes, filtros, acciones secundarias. */
export function Chip({ active, className, ...props }: React.ComponentProps<'button'> & { active?: boolean }) {
  return (
    <button
      type="button"
      // Con role propio (radio, tab) el estado lo dice ese role: aria-pressed además confunde al lector de pantalla.
      aria-pressed={props.role ? undefined : active}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-sm font-semibold whitespace-nowrap',
        press,
        active ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('rounded-[calc(var(--radius)+4px)] border bg-card', className)} {...props} />;
}

/** Barra fija abajo con el CTA principal (zona del pulgar), respetando el área segura del celular. */
export function BottomBar({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 border-t bg-card px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]',
        className,
      )}
      {...props}
    />
  );
}

/** Rótulo de sección: "TARDE", "NOCHE · $38.000". */
export function SectionLabel({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      className={cn('mt-5 mb-2 text-[13px] font-bold tracking-[0.08em] text-muted-foreground uppercase', className)}
      {...props}
    />
  );
}

/** Bloque de carga: ocupa el lugar del contenido que va a aparecer (sin animación si el sistema pide menos movimiento). */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div aria-hidden className={cn('rounded-md bg-skeleton motion-safe:animate-pulse', className)} {...props} />;
}

/** Renglón de texto en carga: el contenedor tiene el alto del renglón real (`className`: alto y ancho), la barra es más baja. */
export function SkeletonLine({ className, barClassName }: { className?: string; barClassName?: string }) {
  return (
    <div aria-hidden className={cn('flex h-5 items-center', className)}>
      <Skeleton className={cn('h-3/5 w-full', barClassName)} />
    </div>
  );
}

/** Texto en carga dentro de un renglón que ya tiene su tipografía: hereda el alto y el color del texto que reemplaza. */
export function SkeletonText({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block h-[0.75em] w-32 max-w-full rounded-sm bg-current/15 align-middle motion-safe:animate-pulse',
        className,
      )}
    />
  );
}
