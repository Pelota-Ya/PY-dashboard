/* eslint-disable @next/next/no-img-element -- las imágenes ya vienen achicadas en WebP desde el almacenamiento */
import { ImageIcon } from 'lucide-react';
import type { ClubImages } from '@/lib/types/club-images';

/**
 * Cómo se ve la cabecera del link del club: el banner con un degradé abajo, y encima el logo y el nombre
 * (propuesta "Header con foto" de pelota-ya-diseno). Sin banner, un fondo oscuro que lo dice.
 */
export function BannerPreview({ images, clubName }: { images: ClubImages; clubName: string }) {
  const { banner, logo } = images;
  return (
    <div className="relative aspect-[3/2] w-full overflow-hidden bg-foreground text-background md:aspect-[3/1]">
      {banner ? (
        <img
          src={banner.url}
          alt={`Banner de ${clubName}`}
          width={banner.width}
          height={banner.height}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <p className="absolute inset-x-0 top-[30%] flex flex-col items-center gap-1 text-center text-sm text-background/80">
          <ImageIcon aria-hidden className="size-7" />
          Sin banner
        </p>
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 p-4 text-white">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white text-xl font-bold text-foreground">
          {logo ? (
            <img
              src={logo.url}
              alt={`Logo de ${clubName}`}
              width={logo.width}
              height={logo.height}
              className="size-full object-contain"
            />
          ) : (
            <span aria-hidden>{clubName.trim().charAt(0).toUpperCase()}</span>
          )}
        </div>
        <p className="min-w-0 text-xl leading-tight font-bold break-words drop-shadow">{clubName}</p>
      </div>
    </div>
  );
}
