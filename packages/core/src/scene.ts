import type { KareDocument, PathPoint } from "./document";
import type { Id } from "./ids";

export interface ResolvedShape {
  readonly id: Id;
  /** Dünya koordinatında noktalar. */
  readonly points: readonly PathPoint[];
  readonly closed: boolean;
}

export interface ResolvedLayer {
  readonly id: Id;
  readonly visible: boolean;
  readonly shapes: readonly ResolvedShape[];
}

/**
 * Belirli bir karede çözülmüş, çizilmeye hazır sahne. Renderer yalnızca bunu görür;
 * doküman modelini ve animasyon kanallarını bilmez.
 */
export interface ResolvedScene {
  readonly frame: number;
  readonly width: number;
  readonly height: number;
  /** Alttan üste çizim sırasıyla. */
  readonly layers: readonly ResolvedLayer[];
}

/**
 * Saf fonksiyon: aynı doküman ve kare her zaman aynı sahneyi verir.
 * Katman dönüşümleri (v0.4) ve kanallar (v0.5) eklenene kadar noktalar olduğu gibi aktarılır.
 */
export function evaluate(doc: KareDocument, frame: number): ResolvedScene {
  return {
    frame,
    width: doc.meta.width,
    height: doc.meta.height,
    layers: doc.layers.map((layer) => ({
      id: layer.id,
      visible: layer.visible,
      shapes: layer.shapes,
    })),
  };
}
