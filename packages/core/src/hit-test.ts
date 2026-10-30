import { distance, projectOnSegment, type Vec2 } from "@kare/geometry";
import type { Id } from "./ids";
import type { ResolvedLayer, ResolvedScene, ResolvedShape } from "./scene";

export type HitResult =
  | {
      readonly kind: "point";
      readonly layerId: Id;
      readonly shapeId: Id;
      readonly pointId: Id;
    }
  | {
      readonly kind: "segment";
      readonly layerId: Id;
      readonly shapeId: Id;
      /** Parçanın başladığı noktanın indeksi; parça `index` ile `index + 1` (kapalıysa 0) arasıdır. */
      readonly index: number;
      /** Parça üzerindeki en yakın nokta. */
      readonly point: Vec2;
    };

/** Şeklin kaç doğru parçası olduğu: açık şekilde n-1, kapalıda n. */
export function segmentCount(shape: ResolvedShape): number {
  const n = shape.points.length;
  if (n < 2) return 0;
  return shape.closed ? n : n - 1;
}

/**
 * Katmanda `p`'ye `tolerance` mesafesindeki en yakın nesneyi bulur. Noktalar çizgilere göre
 * önceliklidir; eşit mesafede üstteki (dizide sonraki) şekil kazanır.
 */
export function hitTestLayer(layer: ResolvedLayer, p: Vec2, tolerance: number): HitResult | null {
  let best: HitResult | null = null;
  let bestDistance = Infinity;

  for (let s = layer.shapes.length - 1; s >= 0; s--) {
    const shape = layer.shapes[s];
    if (!shape) continue;
    for (const point of shape.points) {
      const d = distance(p, point);
      if (d <= tolerance && d < bestDistance) {
        bestDistance = d;
        best = { kind: "point", layerId: layer.id, shapeId: shape.id, pointId: point.id };
      }
    }
  }
  if (best) return best;

  for (let s = layer.shapes.length - 1; s >= 0; s--) {
    const shape = layer.shapes[s];
    if (!shape) continue;
    const n = shape.points.length;
    for (let i = 0; i < segmentCount(shape); i++) {
      const a = shape.points[i];
      const b = shape.points[(i + 1) % n];
      if (!a || !b) continue;
      const projection = projectOnSegment(p, a, b);
      if (projection.distance <= tolerance && projection.distance < bestDistance) {
        bestDistance = projection.distance;
        best = {
          kind: "segment",
          layerId: layer.id,
          shapeId: shape.id,
          index: i,
          point: projection.point,
        };
      }
    }
  }
  return best;
}

/** En üstteki katmandan başlayarak arar; varsayılan olarak gizli katmanları atlar. */
export function hitTestScene(
  scene: ResolvedScene,
  p: Vec2,
  tolerance: number,
  filter: (layer: ResolvedLayer) => boolean = (layer) => layer.visible,
): HitResult | null {
  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const layer = scene.layers[i];
    if (!layer || !filter(layer)) continue;
    const hit = hitTestLayer(layer, p, tolerance);
    if (hit) return hit;
  }
  return null;
}
