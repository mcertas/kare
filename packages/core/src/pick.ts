import { invert, transformPoint, type Vec2 } from "@kare/geometry";
import type { KareDocument } from "./document";
import { hitTestLayer, toLayerSpace } from "./hit-test";
import type { Id } from "./ids";
import { boxBounds, findLayer } from "./layers";
import type { ResolvedLayer, ResolvedScene } from "./scene";

/** Çözülmüş katman bu dünya noktasında çizim gösteriyor mu? */
function covers(doc: KareDocument, layer: ResolvedLayer, p: Vec2, tolerance: number): boolean {
  if (layer.kind === "vector") {
    const local = toLayerSpace(layer, p, tolerance);
    if (local && hitTestLayer(layer, local.point, local.tolerance)) return true;
    // Metin ve not katmanının şekli yok: yazının kutusu.
    const source = findLayer(doc, layer.id);
    const box = source?.type === "vector" ? boxBounds(source) : null;
    if (!local || !box) return false;
    const { x, y } = local.point;
    return x >= box.x && y >= box.y && x <= box.x + box.width && y <= box.y + box.height;
  }
  if (layer.kind !== "image") return false;
  const inverse = invert(layer.matrix);
  if (!inverse) return false;
  // Bükülmüş resimde yaklaşık: resmin düz dikdörtgeni.
  const { x, y } = transformPoint(inverse, p);
  return x >= 0 && y >= 0 && x <= layer.width && y <= layer.height;
}

/**
 * Dünya koordinatındaki noktada görünen katmanlar, üstteki önce (ADR 0083, "Select layer").
 * Sembolün içindeki çizim sembol katmanını verir; gizli ve saydam (opaklığı 0) katmanlar yok.
 */
export function layersAt(
  doc: KareDocument,
  scene: ResolvedScene,
  p: Vec2,
  tolerance: number,
): Id[] {
  const found: Id[] = [];
  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const layer = scene.layers[i];
    if (!layer?.visible || layer.opacity <= 0 || !covers(doc, layer, p, tolerance)) continue;
    // Sembol örneğinin içindekilerin kimliği "<örnek>/<katman>".
    const id = layer.id.split("/")[0] ?? layer.id;
    if (!found.includes(id) && findLayer(doc, id)) found.push(id);
  }
  return found;
}
