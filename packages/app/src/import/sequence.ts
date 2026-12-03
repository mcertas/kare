import { MAX_RASTER_SIZE } from "@kare/io";

// Resim dizisi içe aktarma (v2.23): kaba animasyonun kareleri (walk_001.png, walk_002.png…) tek
// bir raster katmanına, her biri bir çizim olarak.

/** Dosya adının sırası: içindeki sayılar sayı olarak karşılaştırılır (frame2 < frame10). */
export function sequenceOrder<T extends { readonly name: string }>(files: readonly T[]): T[] {
  return [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }),
  );
}

/**
 * Katmanın adı: dosya adlarının ortak başı, sondaki numara ve ayraçlar atılmış ("walk_001.png",
 * "walk_002.png" → "walk"); ortak bir ad yoksa "Image sequence".
 */
export function sequenceName(names: readonly string[]): string {
  const stems = names.map((n) => n.replace(/\.[^.]+$/, ""));
  const first = stems[0] ?? "";
  let common = first;
  for (const stem of stems) {
    while (common && !stem.startsWith(common)) common = common.slice(0, -1);
  }
  const trimmed = common.replace(/[\d\s._-]+$/, "");
  return trimmed || "Image sequence";
}

/** Çizimlerin boyutu: ilk resmin boyutu, en büyük kenar raster sınırını aşmayacak şekilde. */
export function sequenceSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_RASTER_SIZE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface LoadedSequence {
  readonly width: number;
  readonly height: number;
  /** PNG data URL'leri, sırayla. */
  readonly sources: string[];
  /** Boyutu ilk resimden farklı olup ortalanarak sığdırılan resim sayısı. */
  readonly resized: number;
}

/**
 * Resimleri okur ve aynı boyutta PNG çizimlere çevirir (JPG de olabilir). Boyutu farklı
 * resimler oranı korunarak ortalanır. Okunamayan dosya hata fırlatır (adıyla).
 */
export async function loadSequence(
  files: readonly File[],
  onProgress?: (done: number, total: number) => void,
): Promise<LoadedSequence> {
  const first = files[0];
  if (!first) throw new Error("No images were chosen.");
  let size: { width: number; height: number } | null = null;
  let resized = 0;
  const sources: string[] = [];
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare the images.");
  for (const [i, file] of files.entries()) {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error(`Couldn't read ${file.name}. Choose PNG or JPG images.`);
    }
    if (!size) {
      size = sequenceSize(bitmap.width, bitmap.height);
      canvas.width = size.width;
      canvas.height = size.height;
    }
    if (bitmap.width !== size.width || bitmap.height !== size.height) resized++;
    const scale = Math.min(size.width / bitmap.width, size.height / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.drawImage(bitmap, (size.width - w) / 2, (size.height - h) / 2, w, h);
    bitmap.close();
    sources.push(canvas.toDataURL("image/png"));
    onProgress?.(i + 1, files.length);
  }
  return { width: size?.width ?? 1, height: size?.height ?? 1, sources, resized };
}
