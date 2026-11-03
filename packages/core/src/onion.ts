import type { KareDocument } from "./document";
import type { Id } from "./ids";
import { flattenLayers, locateLayer } from "./layers";
import { evaluate, type ResolvedScene } from "./scene";

/** Onion skin'de gösterilen bir komşu kare. */
export interface OnionFrame {
  readonly frame: number;
  /** Geçerli kareye uzaklık: önceki kareler negatif, sonrakiler pozitif. */
  readonly offset: number;
  /** Yalnızca ilgili katmanları içeren sahne. */
  readonly scene: ResolvedScene;
}

/**
 * Onion skin'de gösterilecek katmanlar: etkin katman ve altındakiler. Etkin katman bir switch
 * katmanının içindeyse switch'in tamamı (kare kare çizimde komşu karelerin çizimi görünsün).
 */
export function onionLayerIds(doc: KareDocument, layerId: Id): Set<Id> {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return new Set();
  const root = location.parent?.type === "switch" ? location.parent : location.layer;
  return new Set(flattenLayers([root]).map((entry) => entry.layer.id));
}

/**
 * Geçerli karenin önündeki ve arkasındaki `count` karenin, yalnızca etkin katmanı (bkz.
 * `onionLayerIds`) içeren sahneleri; doküman sınırları dışındaki kareler atlanır. Uzaktan
 * yakına sıralı (yakın kareler üstte çizilsin).
 */
export function onionSkin(
  doc: KareDocument,
  frame: number,
  layerId: Id,
  count: number,
): OnionFrame[] {
  const ids = onionLayerIds(doc, layerId);
  if (ids.size === 0 || count <= 0) return [];
  const last = doc.meta.duration - 1;
  const frames: OnionFrame[] = [];
  for (let distance = count; distance >= 1; distance--) {
    for (const offset of [-distance, distance]) {
      const target = frame + offset;
      if (target < 0 || target > last) continue;
      const scene = evaluate(doc, target);
      frames.push({
        frame: target,
        offset,
        scene: { ...scene, layers: scene.layers.filter((l) => ids.has(l.id)) },
      });
    }
  }
  return frames;
}
