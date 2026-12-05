import { z } from 'zod';

export const MAX_PRICE = 100_000_000;

/**
 * Precio en pesos enteros como lo escribe el encargado: "38.000", "$ 38.000" o "38000" → 38000.
 * El punto es de miles (es-AR), nunca decimal: `Number('38.000')` daría 38. La coma (centavos) se rechaza.
 * Vacío → `emptyMessage` (en el turno manual, vacío se resuelve antes como "sin precio").
 */
export function pesosSchema(emptyMessage: string) {
  return z
    .string()
    .refine((v) => !v.includes(','), 'Sin centavos: el precio va en pesos enteros.')
    .transform((v) => v.replace(/[.$\s]/g, ''))
    .pipe(
      z
        .string()
        .min(1, emptyMessage)
        .regex(/^\d+$/, 'Escribí el precio en números (ej. 38.000).')
        .transform(Number)
        .refine((p) => p <= MAX_PRICE, 'Hasta $100.000.000.'),
    );
}
