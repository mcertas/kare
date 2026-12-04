// Parçacık katmanının sahnedeki yardımcıları (scene.ts'ten ayrıldı): çizim parçacığın şekilleri
// ve canlı şekil yayıcı (v2.25).

import { IDENTITY, invert, multiply, type Mat2D } from "@kare/geometry";

import type {
  Animation,
  KareDocument,
  Layer,
  ParticleEmitterShape,
  ParticleSprite,
} from "./document";

import { findLayer, layerMatrix } from "./layers";

import { emitterShapeFrom } from "./particles";
import { type ResolvedShape, type ResolvedParticleSprite } from "./scene-types";
import { resolveShapes } from "./scene-shapes";
import { sameMatrix } from "./scene-deform";

export const liveEmitters = new WeakMap<
  ParticleEmitterShape,
  { shapes: readonly ResolvedShape[]; matrix: Mat2D; shape: ParticleEmitterShape }
>();

/**
 * Canlı şekil yayıcı (v2.25): bağlı şekiller bu karedeki halleriyle, kaynak katmanın koordinatından
 * parçacık katmanınınkine (ikisinin kayıtlı dönüşümleriyle) çevrilerek. Bağ yoksa, kaynak
 * bulunamazsa kayıtlı kopya. Şekiller ve dönüşüm değişmedikçe aynı nesne döner (örnekleyici
 * önbellekte kalır).
 */
export function liveEmitterShape(
  doc: KareDocument,
  layer: Layer & { type: "particles" },
  animation: Animation,
  frame: number,
): ParticleEmitterShape | undefined {
  const stored = layer.particles.emitterShape;
  const link = stored?.source;
  if (!stored || !link) return stored;
  const source = findLayer(doc, link.layerId);
  if (source?.type !== "vector") return stored;
  const ids = new Set(link.shapeIds);
  const shapes = source.shapes.filter((s) => ids.has(s.id));
  if (shapes.length === 0) return stored;
  const resolved = resolveShapes(shapes, animation, frame, new Map(), new Map());
  const inverse = invert(layerMatrix(layer.transform)) ?? IDENTITY;
  const matrix = multiply(inverse, layerMatrix(source.transform));
  const hit = liveEmitters.get(stored);
  if (
    hit &&
    sameMatrix(hit.matrix, matrix) &&
    hit.shapes.length === resolved.length &&
    hit.shapes.every((s, i) => s === resolved[i])
  ) {
    return hit.shape;
  }
  const made = emitterShapeFrom(resolved, matrix);
  if (!made) return stored;
  const shape: ParticleEmitterShape = { ...made, mode: stored.mode, source: link };
  liveEmitters.set(stored, { shapes: resolved, matrix, shape });
  return shape;
}

/**
 * Çizim parçacığın şekilleri (v2.25): kaynak vektör katmanının şekilleri bu karedeki halleriyle
 * (nokta ve stil anahtarları: kanat çırpan kuş). Katman yoksa, vektör değilse ya da boşsa
 * `null` (parçacıklar biçimleriyle çizilir).
 */
export function particleSprite(
  doc: KareDocument,
  sprite: ParticleSprite | undefined,
  animation: Animation,
  frame: number,
): ResolvedParticleSprite | null {
  if (!sprite) return null;
  const source = findLayer(doc, sprite.layerId);
  if (source?.type !== "vector" || source.shapes.length === 0) return null;
  const shapes = resolveShapes(source.shapes, animation, frame, new Map(), new Map());
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
    }
  }
  const size = Math.max(maxX - minX, maxY - minY);
  if (!(size > 0)) return null;
  return { shapes, center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, size };
}
