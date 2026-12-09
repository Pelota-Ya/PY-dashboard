import { cn } from '@/lib/utils';

const R = 32;
const C = 2 * Math.PI * R;

/** Anillo del contador: se llena con el tiempo jugado. `progress` null = punteado (todavía no empezó). */
export function Ring({
  progress,
  className,
  children,
}: {
  progress: number | null;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('relative mx-auto size-[76px]', className)}>
      <svg viewBox="0 0 76 76" className="size-full -rotate-90" aria-hidden>
        <circle
          cx="38"
          cy="38"
          r={R}
          fill="none"
          stroke="var(--border)"
          strokeWidth="8"
          strokeDasharray={progress === null ? '6 6' : undefined}
        />
        {progress !== null && (
          <circle
            cx="38"
            cy="38"
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - Math.max(0.02, progress))}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">{children}</div>
    </div>
  );
}
