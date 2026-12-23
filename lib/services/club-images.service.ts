import { api } from '@/lib/api-client';
import type { ClubImages, SingleImageKind } from '@/lib/types/club-images';

const images = (clubId: string) => `/clubs/${encodeURIComponent(clubId)}/images`;

/** Una foto de celular con 4G malo tarda: se le da más que los 10 s de un pedido común. */
const UPLOAD_TIMEOUT_MS = 90_000;

const fileBody = (file: File) => {
  const body = new FormData();
  body.append('file', file);
  return body;
};

/** Logo, banner y fotos del complejo. Verlas: cualquier encargado. Cambiarlas: solo el dueño. */
export const clubImagesService = {
  get: (clubId: string) => api<ClubImages>(images(clubId)),
  setSingle: (clubId: string, kind: SingleImageKind, file: File) =>
    api<ClubImages>(`${images(clubId)}/${kind}`, { method: 'PUT', body: fileBody(file), timeoutMs: UPLOAD_TIMEOUT_MS }),
  removeSingle: (clubId: string, kind: SingleImageKind) =>
    api<ClubImages>(`${images(clubId)}/${kind}`, { method: 'DELETE' }),
  addPhoto: (clubId: string, file: File) =>
    api<ClubImages>(`${images(clubId)}/photos`, { method: 'POST', body: fileBody(file), timeoutMs: UPLOAD_TIMEOUT_MS }),
  removePhoto: (clubId: string, photoId: string) =>
    api<ClubImages>(`${images(clubId)}/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' }),
  /** Tienen que ir todas las fotos, sin repetir: si no, PHOTO_ORDER_MISMATCH. */
  reorderPhotos: (clubId: string, ids: string[]) =>
    api<ClubImages>(`${images(clubId)}/photos/order`, { method: 'PUT', body: JSON.stringify({ ids }) }),
};
