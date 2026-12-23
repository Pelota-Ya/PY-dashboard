/** Espejo de `ClubImages` en docs/contrato-api.md de la API (`GET /clubs/:clubId/images`). */
export type ClubImage = { url: string; width: number; height: number };

export type ClubImages = {
  logo: ClubImage | null;
  banner: ClubImage | null;
  /** Fotos del complejo, en el orden en que las ve el jugador. */
  photos: (ClubImage & { id: string })[];
};

export type SingleImageKind = 'logo' | 'banner';
