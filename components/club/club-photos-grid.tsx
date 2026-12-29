'use client';

import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import { ImagePickButton } from '@/components/club/image-pick-button';
import { MAX_PHOTOS } from '@/lib/club-images';
import type { ClubImages } from '@/lib/types/club-images';
import { cn } from '@/lib/utils';

type Photo = ClubImages['photos'][number];

const iconButton =
  'inline-flex size-11 items-center justify-center rounded-[var(--radius)] text-foreground transition duration-150 outline-none hover:bg-muted active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-5';

/** Fotos del complejo en el orden en que las ve el jugador. El dueño las ordena, borra y suma; el encargado solo las ve. */
export function ClubPhotosGrid({
  photos,
  isOwner,
  uploading,
  busy,
  onPick,
  onMove,
  onRemove,
}: {
  photos: Photo[];
  isOwner: boolean;
  /** Texto del botón mientras sube ("Subiendo 2 de 5…"), o null. */
  uploading: string | null;
  /** Se está guardando un cambio: los botones de cada foto esperan. */
  busy: boolean;
  onPick: (files: File[]) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onRemove: (photo: Photo, index: number) => void;
}) {
  const left = MAX_PHOTOS - photos.length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">
        {photos.length === 0
          ? isOwner
            ? 'Todavía no subiste fotos. Mostrá las canchas, el buffet o los vestuarios: el jugador las ve al tocar el banner.'
            : 'El dueño todavía no subió fotos del complejo.'
          : `${photos.length} de ${MAX_PHOTOS} fotos. El jugador las ve en este orden al tocar el banner.`}
      </p>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-[var(--radius)] border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- ya viene achicada en WebP desde el almacenamiento */}
              <img
                src={p.url}
                alt={`Foto ${i + 1} del complejo`}
                width={p.width}
                height={p.height}
                loading="lazy"
                className="aspect-[4/3] w-full bg-muted object-cover"
              />
              {isOwner && (
                <div className="flex items-center justify-between border-t px-1">
                  <div className="flex">
                    <button
                      type="button"
                      className={iconButton}
                      disabled={busy || i === 0}
                      onClick={() => onMove(i, -1)}
                      // plural-ok: es el número de orden de la foto, no una cantidad
                      aria-label={`Mover la foto ${i + 1} antes`}
                    >
                      <ArrowLeft aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      disabled={busy || i === photos.length - 1}
                      onClick={() => onMove(i, 1)}
                      // plural-ok: es el número de orden de la foto, no una cantidad
                      aria-label={`Mover la foto ${i + 1} después`}
                    >
                      <ArrowRight aria-hidden />
                    </button>
                  </div>
                  <button
                    type="button"
                    className={cn(iconButton, 'text-destructive')}
                    disabled={busy}
                    onClick={() => onRemove(p, i)}
                    aria-label={`Borrar la foto ${i + 1}`}
                  >
                    <Trash2 aria-hidden />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {isOwner &&
        (left > 0 ? (
          <ImagePickButton multiple disabled={!!uploading} onPick={onPick} className="self-start">
            <ImagePlus aria-hidden /> {uploading ?? (photos.length ? 'Agregar fotos' : 'Subir fotos')}
          </ImagePickButton>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            Llegaste al máximo de {MAX_PHOTOS}. Borrá una para subir otra.
          </p>
        ))}
    </div>
  );
}
