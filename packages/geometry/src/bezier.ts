import type { SegmentProjection } from "./segment";
import { distance, type Vec2 } from "./vec2";

/** Kübik bezier: başlangıç, iki kontrol noktası, bitiş. */
export type Cubic = readonly [p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2];

export function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function cubicAt(c: Cubic, t: number): Vec2 {
  const [p0, p1, p2, p3] = c;
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const d = 3 * mt * t * t;
  const e = t * t * t;
  return {
    x: a * p0.x + b * p1.x + d * p2.x + e * p3.x,
    y: a * p0.y + b * p1.y + d * p2.y + e * p3.y,
  };
}

/** De Casteljau ile `t` noktasından ikiye böler; iki parça birlikte aynı eğriyi çizer. */
export function splitCubic(c: Cubic, t: number): [Cubic, Cubic] {
  const [p0, p1, p2, p3] = c;
  const p01 = lerp(p0, p1, t);
  const p12 = lerp(p1, p2, t);
  const p23 = lerp(p2, p3, t);
  const p012 = lerp(p01, p12, t);
  const p123 = lerp(p12, p23, t);
  const mid = lerp(p012, p123, t);
  return [
    [p0, p01, p012, mid],
    [mid, p123, p23, p3],
  ];
}

const MAX_LENGTH_DEPTH = 16;

/**
 * Eğri uzunluğu. Kiriş ile kontrol çokgeni uzunluğu yeterince yakınlaşana kadar
 * eğriyi ikiye böler; ikisinin ortalaması gerçek uzunluğa yakınsar.
 */
export function cubicLength(c: Cubic, tolerance = 1e-3, depth = 0): number {
  const [p0, p1, p2, p3] = c;
  const chord = distance(p0, p3);
  const polygon = distance(p0, p1) + distance(p1, p2) + distance(p2, p3);
  if (polygon - chord <= tolerance || depth >= MAX_LENGTH_DEPTH) return (polygon + chord) / 2;
  const [left, right] = splitCubic(c, 0.5);
  return cubicLength(left, tolerance / 2, depth + 1) + cubicLength(right, tolerance / 2, depth + 1);
}

/** Eğri üzerinde `p`'ye en yakın nokta: kaba örnekleme + giderek daralan arama. */
export function closestPointOnCubic(c: Cubic, p: Vec2, samples = 32): SegmentProjection {
  let bestT = 0;
  let bestDistance = Infinity;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const d = distance(p, cubicAt(c, t));
    if (d < bestDistance) {
      bestDistance = d;
      bestT = t;
    }
  }

  let step = 1 / samples;
  for (let i = 0; i < 24; i++) {
    for (const t of [bestT - step, bestT + step]) {
      if (t < 0 || t > 1) continue;
      const d = distance(p, cubicAt(c, t));
      if (d < bestDistance) {
        bestDistance = d;
        bestT = t;
      }
    }
    step /= 2;
  }

  return { point: cubicAt(c, bestT), t: bestT, distance: bestDistance };
}

/** Eğriyi eşit `t` aralıklarıyla çoklu çizgiye çevirir; uç noktalar dahildir. */
export function flattenCubic(c: Cubic, segments = 16): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i <= segments; i++) points.push(cubicAt(c, i / segments));
  return points;
}
