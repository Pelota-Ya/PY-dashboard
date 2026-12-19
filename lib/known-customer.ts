/** Lo mínimo de un cliente del club para avisar de quién es un celular. */
export interface KnownCustomer {
  id: string;
  name: string;
  phone: string;
}

const digits = (s: string) => s.replace(/\D/g, '');

/**
 * Con menos de 10 dígitos todavía no es un celular entero (11 2345-6789): no se busca, así no aparece el cliente de
 * otro número que empieza igual.
 */
export const isWholePhone = (phone: string) => digits(phone).length >= 10;

/**
 * El cliente de ese celular, si la búsqueda trajo uno solo y su número termina igual que lo escrito. Así da lo mismo
 * escribirlo con 0 y 15 ("011 15-2345-6789") o con +54 9.
 */
export function matchByPhone(typed: string, items: KnownCustomer[]): KnownCustomer | null {
  if (!isWholePhone(typed) || items.length !== 1) return null;
  return digits(items[0].phone).endsWith(digits(typed).slice(-8)) ? items[0] : null;
}

const same = (a: string, b: string) => {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
  return norm(a) === norm(b);
};

/**
 * Qué decirle al encargado del celular que escribió:
 * - `fill`: no escribió nombre → se completa con el del cliente.
 * - `differs`: escribió otro → "Este celular es de Juan Pérez" (si guarda igual, la API le cambia el nombre).
 * - null: es un celular nuevo o el nombre coincide (sin importar mayúsculas ni tildes).
 */
export function knownCustomerHint(
  found: KnownCustomer | null,
  typedName: string,
): { type: 'fill' | 'differs'; name: string } | null {
  if (!found) return null;
  if (!typedName.trim()) return { type: 'fill', name: found.name };
  return same(found.name, typedName) ? null : { type: 'differs', name: found.name };
}
