import { projectOnSegment } from "./segment";
import type { Vec2 } from "./vec2";

/**
 * Ramer–Douglas–Peucker sadeleştirme: çizginin şeklinden en fazla `tolerance` kadar sapacak
 * şekilde ara noktaları atar. İlk ve son nokta her zaman kalır.
 */
export function simplifyPolyline<T extends Vec2>(points: readonly T[], tolerance: number): T[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;

  // Özyineleme yerine yığın: uzun serbest çizimlerde yığın taşmasın.
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop() ?? [0, 0];
    const a = points[start];
    const b = points[end];
    if (!a || !b) continue;
    let farthest = -1;
    let farthestDistance = tolerance;
    for (let i = start + 1; i < end; i++) {
      const p = points[i];
      if (!p) continue;
      const d = projectOnSegment(p, a, b).distance;
      if (d > farthestDistance) {
        farthest = i;
        farthestDistance = d;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Çoklu çizginin toplam uzunluğu. */
export function polylineLength(points: readonly Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}
