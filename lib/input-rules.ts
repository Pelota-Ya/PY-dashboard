/**
 * Qué se puede escribir en cada tipo de campo. Lo que no corresponde no entra (ni tipeado ni pegado); lo que tiene la
 * forma correcta pero no sirve lo avisa la validación al salir del campo. Mismo archivo en frontend, dashboard y admin;
 * `npm run qa:campos` (workspace) prueba cada campo por su `data-rule`.
 */
import type { ClipboardEvent, FormEvent, HTMLAttributes } from 'react';

export type InputRule = 'telefono' | 'nombre' | 'entero' | 'precio' | 'codigo' | 'codigo-respaldo' | 'slug';

const ALLOWED: Record<InputRule, RegExp> = {
  telefono: /[\d ()+-]/,
  nombre: /[\p{L}\p{M} '’.-]/u,
  entero: /\d/,
  // La coma entra para que el formulario avise "sin centavos" en vez de pegar los números.
  precio: /[\d.,$ ]/,
  codigo: /\d/,
  'codigo-respaldo': /[A-Za-z\d-]/,
  slug: /[a-z\d-]/,
};

const MODE: Partial<Record<InputRule, HTMLAttributes<HTMLInputElement>['inputMode']>> = {
  telefono: 'tel',
  entero: 'numeric',
  precio: 'numeric',
  codigo: 'numeric',
};

/** El texto sin lo que no corresponde a la regla. El link del club pasa a minúsculas y los espacios a guiones. */
export function cleanInput(rule: InputRule, text: string): string {
  const t = rule === 'slug' ? text.toLowerCase().replace(/\s/g, '-') : text;
  return [...t].filter((c) => ALLOWED[rule].test(c)).join('');
}

function insert(e: { preventDefault(): void }, original: string, clean: string) {
  if (clean === original) return;
  e.preventDefault();
  // execCommand dispara el mismo evento input que el tipeo, así react-hook-form y los useState se enteran.
  if (clean) document.execCommand('insertText', false, clean);
}

/** Props para el input: `<input {...register('x')} {...inputRule('telefono', 20)} />`. */
export function inputRule(rule: InputRule, maxLength: number) {
  return {
    'data-rule': rule,
    maxLength,
    inputMode: MODE[rule],
    onBeforeInput: (e: FormEvent<HTMLInputElement>) => {
      const data = (e as unknown as { data?: string | null }).data;
      if (data) insert(e, data, cleanInput(rule, data));
    },
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
      const text = e.clipboardData.getData('text');
      insert(e, text, cleanInput(rule, text));
    },
  };
}

export const PHONE_MESSAGE = 'Revisá el número: código de área y número, por ejemplo 11 2345-6789.';

/**
 * Celular argentino, con la misma idea que normalizeArPhone de la API (que tiene la última palabra): sin +54, 9 ni 0
 * quedan 10 dígitos, o 12 si lleva el 15 después del código de área.
 */
export function isArPhone(value: string): boolean {
  const raw = value.trim();
  let d = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && !d.startsWith('54')) return false;
  d = d.replace(/^54/, '').replace(/^9/, '').replace(/^0/, '');
  if (d.length === 10) return true;
  return d.length === 12 && [2, 3, 4].some((area) => d.slice(area, area + 2) === '15');
}

/** Igual que PERSON_NAME de la API. */
export const PERSON_NAME = /^\p{L}[\p{L}\p{M} '’.-]*$/u;
export const PERSON_NAME_MESSAGE = 'Empezá con una letra. Solo letras, espacios, apóstrofo, punto o guion.';
