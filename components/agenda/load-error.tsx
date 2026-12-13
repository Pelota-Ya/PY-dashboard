/** No se pudo cargar: el mensaje de la API y "Reintentar" con área tocable de 44 px. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p role="alert" className="mt-5 text-sm">
      {message}{' '}
      <button
        type="button"
        className="inline-flex min-h-11 items-center font-bold underline underline-offset-2"
        onClick={onRetry}
      >
        Reintentar
      </button>
    </p>
  );
}
