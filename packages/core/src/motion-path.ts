import { multiply, transformPoint, type Vec2 } from "@kare/geometry";
import type { KareDocument } from "./document";
import type { Id } from "./ids";
import { findLayer, layerTimeMap } from "./layers";
import { evaluate, type ResolvedScene } from "./scene";
import { FIRST_FRAME } from "./frames";

// Hareket yolu (v1.11): bir katmanın pivotunun ya da bir kemiğin ucunun kareler boyunca
// sayfadaki (kameranın gördüğü) konumu. Editör bunu tuvalde kare noktalarıyla çizer.

/** Yolu çizilen şey: katmanın pivotu ya da kemik katmanındaki bir kemiğin ucu. */
export type MotionPathTarget =
  | { readonly kind: "layer"; readonly layerId: Id }
  | { readonly kind: "bone"; readonly layerId: Id; readonly boneId: Id };

export interface MotionPathSample {
  readonly frame: number;
  readonly point: Vec2;
}

/** Hedefin bu sahnedeki konumu (sayfa koordinatında); hedef yoksa `null`. */
export function motionPathPoint(scene: ResolvedScene, target: MotionPathTarget): Vec2 | null {
  const layer = scene.layers.find((l) => l.id === target.layerId);
  if (!layer) return null;
  if (target.kind === "layer") {
    return transformPoint(layer.matrix, { x: layer.transform.pivotX, y: layer.transform.pivotY });
  }
  if (layer.kind !== "bone") return null;
  const bone = layer.bones.find((b) => b.id === target.boneId);
  if (!bone) return null;
  return transformPoint(multiply(layer.matrix, bone.matrix), { x: bone.values.length, y: 0 });
}

/**
 * Yolun örnekleneceği kareler: doküman kısaysa hepsi; uzunsa geçerli karenin çevresinde en çok
 * `budget` kare (her kare bütün sahneyi çözer, uzun projelerde yavaşlamasın).
 */
export function motionPathFrames(duration: number, frame: number, budget = 120): number[] {
  // Animasyonun kareleri 1..süre; kurulum karesi (0) yolda yok (v2.27).
  const last = Math.max(FIRST_FRAME, Math.floor(duration));
  let from = FIRST_FRAME;
  let to = last;
  if (last - FIRST_FRAME + 1 > budget) {
    const half = Math.floor(budget / 2);
    from = Math.max(FIRST_FRAME, Math.min(Math.round(frame) - half, last + 1 - budget));
    to = from + budget - 1;
  }
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** Hedefin verilen karelerdeki konumları (hedefin bulunmadığı kareler atlanır). */
export function motionPath(
  doc: KareDocument,
  target: MotionPathTarget,
  frames: readonly number[],
): MotionPathSample[] {
  return frames.flatMap((frame) => {
    const point = motionPathPoint(evaluate(doc, frame), target);
    return point ? [{ frame, point }] : [];
  });
}

/**
 * Hedefin anahtarlarının ana zaman çizelgesindeki kareleri (sıralı, tekil): katmanın dönüşüm
 * ve yol kanalları ya da kemiğin kanalları. Katman zamanı (Time) kaydırılmışsa çevrilir.
 */
export function motionPathKeyFrames(doc: KareDocument, target: MotionPathTarget): number[] {
  const channels =
    target.kind === "layer"
      ? Object.values(doc.animation.layers[target.layerId] ?? {})
      : [
          ...Object.values(doc.animation.bones[target.boneId] ?? {}),
          ...(doc.animation.boneParents?.[target.boneId]
            ? [doc.animation.boneParents[target.boneId]]
            : []),
        ];
  if (!findLayer(doc, target.layerId)) return [];
  const time = layerTimeMap(doc, target.layerId);
  const frames = new Set<number>();
  for (const channel of channels) {
    for (const key of channel?.keys ?? []) frames.add(time.toGlobal(key.frame));
  }
  return [...frames].sort((a, b) => a - b);
}
