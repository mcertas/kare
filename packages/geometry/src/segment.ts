import { distance, type Vec2 } from "./vec2";

export interface Segment {
  readonly a: Vec2;
  readonly b: Vec2;
}

export interface SegmentProjection {
  /** Doğru parçası üzerindeki en yakın nokta. */
  readonly point: Vec2;
  /** `a`'dan `b`'ye 0–1 arası konum. */
  readonly t: number;
  readonly distance: number;
}

export function projectOnSegment(p: Vec2, a: Vec2, b: Vec2): SegmentProjection {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const raw = lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
  const t = Math.min(1, Math.max(0, raw));
  const point = { x: a.x + dx * t, y: a.y + dy * t };
  return { point, t, distance: distance(p, point) };
}
