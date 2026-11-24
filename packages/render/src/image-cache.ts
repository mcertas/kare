// Resim önbelleğinin boşaltılması (v2.10.1). Raster boyamada her fırça darbesi yeni bir resim
// (data URL) üretir; çiziciler resimleri adresine göre saklar. Önbellek sınırı aşınca son
// çizimlerde kullanılmayan en eski resimler bırakılır (Canvas2D: ImageBitmap.close, WebGPU:
// doku silinir). DOM'suz; çiziciler kendi bırakma işlemlerini verir.

/**
 * Bırakılacak anahtarlar: önbellekte `limit`ten fazla kayıt varsa, son `keep` çizimde
 * kullanılmamış olanlardan en eskiler, sayı `limit`e inene kadar. `now` çizim sayacıdır.
 */
export function staleKeys<K>(
  lastUse: ReadonlyMap<K, number>,
  now: number,
  limit: number,
  keep = 2,
): K[] {
  if (lastUse.size <= limit) return [];
  const old = [...lastUse].filter(([, used]) => used <= now - keep).sort((a, b) => a[1] - b[1]);
  return old.slice(0, lastUse.size - limit).map(([key]) => key);
}

/** Resim önbelleğinin en çok kaydı (her çizici için). */
export const IMAGE_CACHE_LIMIT = 48;
