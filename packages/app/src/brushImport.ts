import {
  createDocumentBrush,
  createDocumentTexture,
  type DocumentBrush,
  type DocumentTexture,
} from "@kare/core";
import { createScratchCanvas, scratchContext, scratchToPng } from "@kare/render";

/** İçe aktarılan fırça görüntüsünün en uzun kenarı; büyükse küçültülür (dosya boyutu, hız). */
export const MAX_BRUSH_SIZE = 256;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

/** Dosya adından fırça adı: uzantısız. */
export function brushName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").trim() || "Brush";
}

/**
 * Bir görüntü dosyasından (PNG önerilir, saydamlık korunur) doküman fırçası yapar. Büyük
 * görüntü oranı korunarak küçültülür ve PNG olarak saklanır.
 */
export async function readBrushFile(file: File): Promise<DocumentBrush> {
  const { src, width, height } = await readResizedImage(file, MAX_BRUSH_SIZE);
  return createDocumentBrush(brushName(file.name), src, width, height);
}

/** Doku resminin en uzun kenarı; büyükse küçültülür. */
export const MAX_TEXTURE_SIZE = 1024;

/** Görüntü dosyasından doku (dolgu deseni) yapar; büyükse oranı korunarak küçültülür. */
export async function readTextureFile(file: File): Promise<DocumentTexture> {
  const { src, width, height } = await readResizedImage(file, MAX_TEXTURE_SIZE);
  return createDocumentTexture(brushName(file.name), src, width, height);
}

/** Görüntüyü en uzun kenarı `max` olacak şekilde küçültüp PNG data URL olarak verir. */
async function readResizedImage(
  file: File,
  max: number,
): Promise<{ src: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = createScratchCanvas(width, height);
    const ctx = canvas && scratchContext(canvas);
    if (!canvas || !ctx) throw new Error("Canvas is not available");
    ctx.drawImage(bitmap, 0, 0, width, height);
    return { src: await blobToDataUrl(await scratchToPng(canvas)), width, height };
  } finally {
    bitmap.close();
  }
}
