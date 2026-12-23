/** Fotos del complejo por club (lo exige la API: PHOTO_LIMIT). */
export const MAX_PHOTOS = 8;

/** Tope de la foto antes de achicarla (la API responde IMAGE_TOO_LARGE). */
export const MAX_UPLOAD_MB = 10;

/** Lo que acepta la API. Sin HEIC: Safari convierte a JPEG las fotos del iPhone al elegirlas con este accept. */
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Por qué no se puede subir este archivo, con el mismo texto que daría la API. Null si está bien. */
export function fileProblem(file: Pick<File, 'size' | 'type'>): string | null {
  // Algunos navegadores no informan el tipo: en ese caso decide la API, que mira el contenido.
  if (file.type && !ACCEPTED_TYPES.includes(file.type)) {
    return 'No pudimos leer esa imagen. Probá con una foto en JPG, PNG o WebP.';
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `La foto pesa más de ${MAX_UPLOAD_MB} MB. Probá con otra o sacala de nuevo con menos calidad.`;
  }
  return null;
}

/**
 * De las fotos elegidas, las que entran hasta llegar al tope. `skipped` dice cuántas quedaron afuera, para avisarlo.
 */
export function photosThatFit<T>(chosen: T[], current: number): { toUpload: T[]; skipped: number } {
  const room = Math.max(0, MAX_PHOTOS - current);
  return { toUpload: chosen.slice(0, room), skipped: Math.max(0, chosen.length - room) };
}

/** Mueve la foto `index` un lugar hacia adelante (-1) o hacia atrás (+1). Fuera de rango, el mismo orden. */
export function movePhoto(ids: string[], index: number, delta: -1 | 1): string[] {
  const to = index + delta;
  if (index < 0 || index >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Aviso cuando se eligieron más fotos de las que entran. */
export function skippedPhotosMessage(uploaded: number, skipped: number): string {
  const rest = skipped === 1 ? 'La otra no se subió.' : `Las otras ${skipped} no se subieron.`;
  if (uploaded === 0)
    return `Ya tenés ${MAX_PHOTOS} fotos, que es el máximo. ${skipped === 1 ? 'Esa no se subió.' : 'No se subió ninguna.'}`;
  return `${uploaded === 1 ? 'Entra 1 más' : `Entran ${uploaded} más`}: el máximo es ${MAX_PHOTOS} fotos. ${rest}`;
}
