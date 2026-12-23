'use client';

import { ImageUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BannerPreview } from '@/components/club/banner-preview';
import { ClubPhotosGrid } from '@/components/club/club-photos-grid';
import { ImagePickButton } from '@/components/club/image-pick-button';
import { Sheet } from '@/components/sheet';
import { Button, Card, SectionLabel, Skeleton } from '@/components/ui-pasto';
import { useClubImages } from '@/hooks/use-club-images';
import type { ClubRole } from '@/lib/types/panel';
import type { SingleImageKind } from '@/lib/types/club-images';

type Removing = { kind: SingleImageKind } | { photoId: string; index: number };

const LABEL: Record<SingleImageKind, { name: string; hint: string }> = {
  banner: { name: 'Banner', hint: 'Una foto apaisada de las canchas. Va arriba de todo en tu link.' },
  logo: { name: 'Logo', hint: 'Va redondo, al lado del nombre del club. Mejor con fondo blanco o transparente.' },
};

/** Logo, banner y fotos del complejo, como las ve el jugador en el link. Las cambia solo el dueño. */
export function ClubImagesSection({
  clubId,
  clubName,
  role,
}: {
  clubId: string;
  clubName: string;
  role: ClubRole | null;
}) {
  const images = useClubImages(clubId);
  const [removing, setRemoving] = useState<Removing | null>(null);
  const isOwner = role === 'owner';
  const data = images.query.data;
  const remove = removing && 'kind' in removing ? images.removeSingle : images.removePhoto;
  const uploadingSingle = images.setSingle.isPending ? images.setSingle.variables.kind : null;
  const { progress } = images;

  const confirmRemove = () => {
    if (!removing) return;
    const done = { onSuccess: () => setRemoving(null) };
    if ('kind' in removing) images.removeSingle.mutate(removing.kind, done);
    else images.removePhoto.mutate(removing.photoId, done);
  };

  return (
    <>
      <SectionLabel>Fotos del club</SectionLabel>
      {images.query.isLoading && (
        <Card className="overflow-hidden" aria-busy="true">
          <span className="sr-only">Cargando…</span>
          <Skeleton className="aspect-[3/2] w-full rounded-none md:aspect-[3/1]" />
        </Card>
      )}
      {images.query.error && (
        <div role="alert" className="flex flex-col gap-2">
          <p>{images.query.error.message}</p>
          <Button variant="ghost" size="md" className="self-start" onClick={() => void images.query.refetch()}>
            Reintentar
          </Button>
        </div>
      )}
      {data && (
        <Card className="overflow-hidden">
          <BannerPreview images={data} clubName={clubName} />
          <div className="flex flex-col gap-4 p-4">
            {isOwner &&
              (['banner', 'logo'] as const).map((kind) => (
                <div key={kind} className="flex flex-col gap-2">
                  <div>
                    <p className="font-bold">{LABEL[kind].name}</p>
                    <p className="text-[13px] text-muted-foreground">{LABEL[kind].hint}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ImagePickButton disabled={!!uploadingSingle} onPick={(files) => images.pickSingle(kind, files)}>
                      <ImageUp aria-hidden />
                      {uploadingSingle === kind ? 'Subiendo…' : data[kind] ? `Cambiar ${kind}` : `Subir ${kind}`}
                    </ImagePickButton>
                    {data[kind] && (
                      <Button
                        variant="ghost"
                        size="md"
                        className="text-destructive"
                        disabled={uploadingSingle === kind}
                        onClick={() => {
                          images.removeSingle.reset();
                          setRemoving({ kind });
                        }}
                      >
                        <Trash2 aria-hidden /> Sacar <span className="sr-only">el {kind}</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            <div className="flex flex-col gap-2">
              <p className="font-bold">Fotos del complejo</p>
              <ClubPhotosGrid
                photos={data.photos}
                isOwner={isOwner}
                uploading={
                  progress ? `Subiendo ${Math.min(progress.done + 1, progress.total)} de ${progress.total}…` : null
                }
                busy={images.reorder.isPending || images.addPhotos.isPending}
                onPick={images.pickPhotos}
                onMove={images.move}
                onRemove={(p, index) => {
                  images.removePhoto.reset();
                  setRemoving({ photoId: p.id, index });
                }}
              />
            </div>
          </div>
        </Card>
      )}

      {removing && (
        <Sheet
          title={'kind' in removing ? `¿Sacar el ${removing.kind}?` : `¿Borrar la foto ${removing.index + 1}?`}
          onClose={() => !remove.isPending && setRemoving(null)}
        >
          <div className="flex flex-col gap-3">
            <p>Deja de verse en tu link. Si la querés de vuelta, la tenés que subir de nuevo.</p>
            {remove.error && (
              <p
                role="alert"
                className="rounded-[var(--radius)] border border-destructive/30 p-3 text-sm text-destructive"
              >
                {remove.error.message}
              </p>
            )}
            <Button variant="danger" disabled={remove.isPending} onClick={confirmRemove}>
              {remove.isPending ? 'Sacando…' : 'kind' in removing ? `Sacar el ${removing.kind}` : 'Borrar la foto'}
            </Button>
            <Button variant="ghost" disabled={remove.isPending} onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
