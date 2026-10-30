import type { KareDocument } from "./document";

/**
 * Belirli bir karede çözülmüş, çizilmeye hazır sahne. Renderer yalnızca bunu görür;
 * doküman modelini ve animasyon kanallarını bilmez.
 */
export interface ResolvedScene {
  readonly frame: number;
  readonly width: number;
  readonly height: number;
}

/** Saf fonksiyon: aynı doküman ve kare her zaman aynı sahneyi verir. Kanallar v0.5'te eklenecek. */
export function evaluate(doc: KareDocument, frame: number): ResolvedScene {
  return { frame, width: doc.meta.width, height: doc.meta.height };
}
