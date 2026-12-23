// Achica una imagen en el navegador antes de subirla: el logo se guarda en la base y tiene que pesar poco.
import { coloresDominantes } from '@ritorna/shared/web';

const LADO_MAXIMO = 256;

export async function achicarImagen(archivo: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|heic|heif|avif)$/.test(archivo.type)) {
    throw new Error('Elegí una imagen (PNG, JPG o WebP).');
  }
  const bitmap = await createImageBitmap(archivo).catch(() => {
    throw new Error('No se pudo leer la imagen.');
  });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  const ancho = Math.max(1, Math.round(bitmap.width * escala));
  const alto = Math.max(1, Math.round(bitmap.height * escala));

  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, ancho, alto);
  bitmap.close();

  // WebP con transparencia; si el navegador no sabe generar WebP, devuelve PNG.
  const webp = lienzo.toDataURL('image/webp', 0.85);
  return webp.startsWith('data:image/webp') ? webp : lienzo.toDataURL('image/png');
}

/** Colores principales de una imagen ya achicada (data URL), para sugerirlos como colores del comercio. */
export async function coloresDeImagen(dataUrl: string): Promise<string[]> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = img.naturalWidth;
  lienzo.height = img.naturalHeight;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0);
  return coloresDominantes(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, 2);
}
