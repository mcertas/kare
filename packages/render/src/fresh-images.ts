// Yeni boyanan resimler. Raster izinin sonucu data URL'dir; çizici onu çözene dek katman bir an
// boş kalıyordu. Boyayıcı çözülmüş görüntüyü buraya da koyar; çizici kendi kopyası hazır
// olana kadar bunu gösterir. Görüntüler buranındır: çizici kapatmaz.

const LIMIT = 4;
const fresh = new Map<string, ImageBitmap>();

/** `src`'nin çözülmüş görüntüsünü bir süre elde tutar (en çok son birkaç resim). */
export function keepFreshImage(src: string, bitmap: ImageBitmap): void {
  fresh.get(src)?.close();
  fresh.delete(src);
  fresh.set(src, bitmap);
  for (const [key, old] of fresh) {
    if (fresh.size <= LIMIT) break;
    old.close();
    fresh.delete(key);
  }
}

export const freshImage = (src: string): ImageBitmap | null => fresh.get(src) ?? null;
