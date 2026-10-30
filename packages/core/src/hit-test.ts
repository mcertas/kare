import {
  closestPointOnCubic,
  distance,
  invert,
  pointInPolygons,
  projectOnSegment,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import type { Id } from "./ids";
import { contourPolygon, isStraight, segmentCount, segmentCubic, segmentEnds } from "./path";
import type { ResolvedLayer, ResolvedScene, ResolvedShape, ResolvedVectorLayer } from "./scene";

export type HitResult =
  | {
      readonly kind: "point";
      readonly layerId: Id;
      readonly shapeId: Id;
      readonly contourId: Id;
      readonly pointId: Id;
    }
  | {
      readonly kind: "segment";
      readonly layerId: Id;
      readonly shapeId: Id;
      readonly contourId: Id;
      /** Parçanın başladığı noktanın indeksi; parça `index` ile `index + 1` (kapalıysa 0) arasıdır. */
      readonly index: number;
      /** Parça üzerindeki en yakın noktanın parametresi (0–1); bölme için kullanılır. */
      readonly t: number;
      /** Parça üzerindeki en yakın nokta. */
      readonly point: Vec2;
    }
  | {
      readonly kind: "fill";
      readonly layerId: Id;
      readonly shapeId: Id;
    };

export interface HitTestOptions {
  /**
   * Dolgusu olmayan şekillerin kapalı iç alanını da isabet say (boya kovası için).
   * Varsayılan olarak yalnızca dolgulu şekillerin içi isabettir.
   */
  readonly includeUnfilled?: boolean;
}

export function shapeContainsPoint(shape: ResolvedShape, p: Vec2): boolean {
  const polygons = shape.contours.filter((c) => c.closed).map((c) => contourPolygon(c));
  return polygons.length > 0 && pointInPolygons(polygons, p, shape.style.fillRule);
}

/**
 * Katmanda `p`'ye en yakın nesneyi bulur. `p` ve `tolerance` katmanın kendi koordinatındadır.
 * Öncelik: nokta, sonra çizgi (`tolerance` mesafesinde), sonra dolgu. Eşit mesafede ve
 * dolguda üstteki (dizide sonraki) şekil kazanır.
 */
export function hitTestLayer(
  layer: Pick<ResolvedVectorLayer, "id" | "shapes">,
  p: Vec2,
  tolerance: number,
  options: HitTestOptions = {},
): HitResult | null {
  const shapes = [...layer.shapes].reverse();
  let best: HitResult | null = null;
  let bestDistance = Infinity;

  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const d = distance(p, point);
        if (d <= tolerance && d < bestDistance) {
          bestDistance = d;
          best = {
            kind: "point",
            layerId: layer.id,
            shapeId: shape.id,
            contourId: contour.id,
            pointId: point.id,
          };
        }
      }
    }
  }
  if (best) return best;

  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (let i = 0; i < segmentCount(contour); i++) {
        const ends = segmentEnds(contour, i);
        if (!ends) continue;
        // Düz parçada kesin ve hızlı izdüşüm; eğride sayısal arama.
        const projection = isStraight(ends.a, ends.b)
          ? projectOnSegment(p, ends.a, ends.b)
          : closestPointOnCubic(segmentCubic(ends.a, ends.b), p);
        if (projection.distance <= tolerance && projection.distance < bestDistance) {
          bestDistance = projection.distance;
          best = {
            kind: "segment",
            layerId: layer.id,
            shapeId: shape.id,
            contourId: contour.id,
            index: i,
            t: projection.t,
            point: projection.point,
          };
        }
      }
    }
  }
  if (best) return best;

  for (const shape of shapes) {
    if (shape.style.fill === null && !options.includeUnfilled) continue;
    if (shapeContainsPoint(shape, p)) return { kind: "fill", layerId: layer.id, shapeId: shape.id };
  }
  return null;
}

/** Matrisin ortalama ölçeği; dünya toleransını katman birimine çevirmek için. */
export function matrixScale(m: Mat2D): number {
  const [a, b, c, d] = m;
  return Math.sqrt(Math.abs(a * d - b * c));
}

/** Dünya noktasını katman koordinatına çevirir; sıfır ölçekli katmanda `null`. */
export function toLayerSpace(
  layer: Pick<ResolvedLayer, "matrix">,
  p: Vec2,
  tolerance: number,
): { point: Vec2; tolerance: number } | null {
  const inverse = invert(layer.matrix);
  if (!inverse) return null;
  return { point: transformPoint(inverse, p), tolerance: tolerance / matrixScale(layer.matrix) };
}

/**
 * Dünya koordinatındaki `p` için en üstteki vektör katmanından başlayarak arar; varsayılan
 * olarak gizli katmanları atlar. Sonuçtaki konumlar (ör. çizgi üzerindeki nokta) katman
 * koordinatındadır.
 */
export function hitTestScene(
  scene: ResolvedScene,
  p: Vec2,
  tolerance: number,
  filter: (layer: ResolvedLayer) => boolean = (layer) => layer.visible,
): HitResult | null {
  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const layer = scene.layers[i];
    if (layer?.kind !== "vector" || !filter(layer)) continue;
    const local = toLayerSpace(layer, p, tolerance);
    const hit = local && hitTestLayer(layer, local.point, local.tolerance);
    if (hit) return hit;
  }
  return null;
}
