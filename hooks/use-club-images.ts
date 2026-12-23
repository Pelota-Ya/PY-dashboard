'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { fileProblem, movePhoto, photosThatFit, skippedPhotosMessage } from '@/lib/club-images';
import { clubImagesService } from '@/lib/services/club-images.service';
import type { ClubImages, SingleImageKind } from '@/lib/types/club-images';

const NAMES: Record<SingleImageKind, string> = { logo: 'el logo', banner: 'el banner' };

/** Las elegidas que se pueden mandar. Avisa la primera que no (pesa mucho, no es imagen). */
function usable(files: File[]): File[] {
  const problems = files.map(fileProblem);
  const first = problems.find(Boolean);
  if (first) toast.error(files.length > 1 ? `Una de las fotos no se puede subir. ${first}` : first);
  return files.filter((_, i) => !problems[i]);
}

/** Logo, banner y fotos del complejo de un club: lo que hay y las acciones del dueño (la API vuelve a chequear el rol). */
export function useClubImages(clubId: string) {
  const qc = useQueryClient();
  const key = ['club-images', clubId];
  const query = useQuery({ queryKey: key, queryFn: () => clubImagesService.get(clubId) });
  const save = (data: ClubImages) => qc.setQueryData(key, data);
  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  /** Avance de una subida de varias fotos ("2 de 5"). */
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const setSingle = useMutation({
    mutationFn: ({ kind, file }: { kind: SingleImageKind; file: File }) =>
      clubImagesService.setSingle(clubId, kind, file),
    onSuccess: (data, { kind }) => {
      save(data);
      toast.success(`Listo, ya se ve ${NAMES[kind]} nuevo`);
    },
    onError: (e) => toast.error(e.message),
  });

  const removeSingle = useMutation({
    mutationFn: (kind: SingleImageKind) => clubImagesService.removeSingle(clubId, kind),
    onSuccess: (data, kind) => {
      save(data);
      toast.success(`Sacaste ${NAMES[kind]}`);
    },
  });

  // De a una: la API procesa una foto por vez, y si se cae la señal a la mitad quedan guardadas las que ya subieron.
  const addPhotos = useMutation({
    mutationFn: async (files: File[]) => {
      setProgress({ done: 0, total: files.length });
      for (const [i, file] of files.entries()) {
        save(await clubImagesService.addPhoto(clubId, file));
        setProgress({ done: i + 1, total: files.length });
      }
      return files.length;
    },
    onSuccess: (n) => toast.success(n === 1 ? 'Foto agregada' : `${n} fotos agregadas`),
    onError: (e) => {
      toast.error(e.message);
      refresh();
    },
    onSettled: () => setProgress(null),
  });

  const removePhoto = useMutation({
    mutationFn: (photoId: string) => clubImagesService.removePhoto(clubId, photoId),
    onSuccess: (data) => {
      save(data);
      toast.success('Foto borrada');
    },
  });

  // Se ve movida al instante; si la API no la acepta (alguien cambió las fotos en otro lado), vuelve a lo guardado.
  const reorder = useMutation({
    mutationFn: (ids: string[]) => clubImagesService.reorderPhotos(clubId, ids),
    onMutate: (ids) => {
      const current = qc.getQueryData<ClubImages>(key);
      if (current) {
        const byId = new Map(current.photos.map((p) => [p.id, p]));
        save({ ...current, photos: ids.flatMap((id) => byId.get(id) ?? []) });
      }
    },
    onSuccess: save,
    onError: (e) => {
      toast.error(e.message);
      refresh();
    },
  });

  return {
    query,
    progress,
    setSingle,
    removeSingle,
    addPhotos,
    removePhoto,
    reorder,
    pickSingle: (kind: SingleImageKind, files: File[]) => {
      const [file] = usable(files);
      if (file) setSingle.mutate({ kind, file });
    },
    pickPhotos: (files: File[]) => {
      const { toUpload, skipped } = photosThatFit(usable(files), query.data?.photos.length ?? 0);
      if (skipped) toast.warning(skippedPhotosMessage(toUpload.length, skipped));
      if (toUpload.length) addPhotos.mutate(toUpload);
    },
    move: (index: number, delta: -1 | 1) => {
      const ids = query.data?.photos.map((p) => p.id) ?? [];
      const next = movePhoto(ids, index, delta);
      if (next !== ids) reorder.mutate(next);
    },
  };
}
