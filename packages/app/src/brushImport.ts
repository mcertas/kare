import { createDocumentBrush, type DocumentBrush } from "@kare/core";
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
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_BRUSH_SIZE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = createScratchCanvas(width, height);
    const ctx = canvas && scratchContext(canvas);
    if (!canvas || !ctx) throw new Error("Canvas is not available");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const src = await blobToDataUrl(await scratchToPng(canvas));
    return createDocumentBrush(brushName(file.name), src, width, height);
  } finally {
    bitmap.close();
  }
}
