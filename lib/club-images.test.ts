import { describe, expect, it } from 'vitest';
import { fileProblem, MAX_PHOTOS, movePhoto, photosThatFit, skippedPhotosMessage } from './club-images';

const MB = 1024 * 1024;

describe('fileProblem', () => {
  it('una foto de celular común pasa', () => {
    expect(fileProblem({ type: 'image/jpeg', size: 4 * MB })).toBeNull();
    expect(fileProblem({ type: 'image/png', size: 10 * MB })).toBeNull();
  });

  it('más de 10 MB no se manda: avisa antes de gastar datos', () => {
    expect(fileProblem({ type: 'image/jpeg', size: 10 * MB + 1 })).toMatch(/más de 10 MB/);
  });

  it('un PDF o un GIF no se manda', () => {
    expect(fileProblem({ type: 'application/pdf', size: MB })).toMatch(/JPG, PNG o WebP/);
    expect(fileProblem({ type: 'image/gif', size: MB })).toMatch(/JPG, PNG o WebP/);
  });

  it('sin tipo informado decide la API', () => {
    expect(fileProblem({ type: '', size: MB })).toBeNull();
  });
});

describe('photosThatFit', () => {
  it('sube todas si entran', () => {
    expect(photosThatFit(['a', 'b'], 3)).toEqual({ toUpload: ['a', 'b'], skipped: 0 });
  });

  it(`corta en ${MAX_PHOTOS} y dice cuántas quedaron afuera`, () => {
    expect(photosThatFit(['a', 'b', 'c'], MAX_PHOTOS - 1)).toEqual({ toUpload: ['a'], skipped: 2 });
    expect(photosThatFit(['a'], MAX_PHOTOS)).toEqual({ toUpload: [], skipped: 1 });
  });
});

describe('movePhoto', () => {
  it('cambia de lugar con la de al lado', () => {
    expect(movePhoto(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(movePhoto(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
  });

  it('la primera no va más adelante ni la última más atrás', () => {
    const ids = ['a', 'b'];
    expect(movePhoto(ids, 0, -1)).toBe(ids);
    expect(movePhoto(ids, 1, 1)).toBe(ids);
  });
});

describe('skippedPhotosMessage', () => {
  it.each([
    [5, 1, 'Entran 5 más: el máximo es 8 fotos. La otra no se subió.'],
    [1, 3, 'Entra 1 más: el máximo es 8 fotos. Las otras 3 no se subieron.'],
    [0, 1, 'Ya tenés 8 fotos, que es el máximo. Esa no se subió.'],
    [0, 2, 'Ya tenés 8 fotos, que es el máximo. No se subió ninguna.'],
  ])('%i entran y %i no', (uploaded, skipped, expected) => {
    expect(skippedPhotosMessage(uploaded, skipped)).toBe(expected);
  });
});
