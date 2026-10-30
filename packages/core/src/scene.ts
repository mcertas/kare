import { IDENTITY, multiply, type Mat2D } from "@kare/geometry";
import type { Contour, KareDocument, Layer, ShapeStyle } from "./document";
import type { Id } from "./ids";
import { layerMatrix } from "./layers";
import { resolveAutoHandles } from "./path";

export interface ResolvedShape {
  readonly id: Id;
  /** Katman koordinatında; `auto` noktaların kolları hesaplanmış olarak. */
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
}

interface ResolvedLayerBase {
  readonly id: Id;
  readonly parentId: Id | null;
  /** Katman ve tüm üst grupları görünürse `true`. */
  readonly visible: boolean;
  /** Üst grupların saydamlığıyla çarpılmış. */
  readonly opacity: number;
  /** Katman koordinatından dünya koordinatına. */
  readonly matrix: Mat2D;
}

export interface ResolvedVectorLayer extends ResolvedLayerBase {
  readonly kind: "vector";
  readonly shapes: readonly ResolvedShape[];
}

export interface ResolvedImageLayer extends ResolvedLayerBase {
  readonly kind: "image";
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/** Grubun kendisi çizilmez; dönüşümü için (ör. dönüştürme aracı) sahnede yer alır. */
export interface ResolvedGroupLayer extends ResolvedLayerBase {
  readonly kind: "group";
}

export type ResolvedLayer = ResolvedVectorLayer | ResolvedImageLayer | ResolvedGroupLayer;

/**
 * Belirli bir karede çözülmüş, çizilmeye hazır sahne. Renderer yalnızca bunu görür;
 * doküman modelini ve animasyon kanallarını bilmez.
 */
export interface ResolvedScene {
  readonly frame: number;
  readonly width: number;
  readonly height: number;
  /** Katman ağacı düzleştirilmiş, çizim sırasıyla (grup, alt katmanlarından önce gelir). */
  readonly layers: readonly ResolvedLayer[];
}

function resolveShapes(shapes: readonly ResolvedShape[]): readonly ResolvedShape[] {
  return shapes.map((shape) => {
    const contours = shape.contours.map(resolveAutoHandles);
    // Otomatik kol yoksa aynı nesneyi kullan (gereksiz kopya yapma).
    return contours.every((c, i) => c === shape.contours[i]) ? shape : { ...shape, contours };
  });
}

function resolveLayers(
  layers: readonly Layer[],
  parent: { id: Id | null; matrix: Mat2D; opacity: number; visible: boolean },
  out: ResolvedLayer[],
): void {
  for (const layer of layers) {
    const base = {
      id: layer.id,
      parentId: parent.id,
      visible: parent.visible && layer.visible,
      opacity: parent.opacity * layer.opacity,
      matrix: multiply(parent.matrix, layerMatrix(layer.transform)),
    };
    switch (layer.type) {
      case "vector":
        out.push({ ...base, kind: "vector", shapes: resolveShapes(layer.shapes) });
        break;
      case "image": {
        const { src, width, height } = layer;
        out.push({ ...base, kind: "image", src, width, height });
        break;
      }
      case "group":
        out.push({ ...base, kind: "group" });
        resolveLayers(layer.children, base, out);
        break;
    }
  }
}

/**
 * Saf fonksiyon: aynı doküman ve kare her zaman aynı sahneyi verir. Katman dönüşümleri
 * birleştirilir ve otomatik kollar hesaplanır; animasyon kanalları v0.5'te eklenecek.
 */
export function evaluate(doc: KareDocument, frame: number): ResolvedScene {
  const layers: ResolvedLayer[] = [];
  resolveLayers(doc.layers, { id: null, matrix: IDENTITY, opacity: 1, visible: true }, layers);
  return { frame, width: doc.meta.width, height: doc.meta.height, layers };
}
