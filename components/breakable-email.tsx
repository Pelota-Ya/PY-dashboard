import { Fragment } from 'react';

/**
 * Un email largo se corta después de la @ o antes de un punto, no en cualquier letra ("pelotaya.com.a / r").
 * Si una parte sola no entra en la línea, recién ahí se corta adentro (break-words).
 */
export function BreakableEmail({ email }: { email: string }) {
  const parts = email.split(/(?<=@)|(?=\.)/);
  return (
    <span className="break-words">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {p}
        </Fragment>
      ))}
    </span>
  );
}
