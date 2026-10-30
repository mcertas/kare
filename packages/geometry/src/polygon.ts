import type { Vec2 } from "./vec2";

/**
 * Dolgu kuralı (SVG/Canvas ile aynı anlamda).
 * - `nonzero`: sarım sayısı sıfır değilse içeride. Aynı yönde çizilmiş iç kontur delik açmaz.
 * - `evenodd`: kontur kesişme sayısı tekse içeride. İç kontur her zaman delik açar.
 */
export type FillRule = "nonzero" | "evenodd";

function isLeft(a: Vec2, b: Vec2, p: Vec2): number {
  return (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
}

/** Kapalı çokgenin `p` etrafındaki sarım sayısı (son nokta ilk noktaya bağlanır). */
export function windingNumber(polygon: readonly Vec2[], p: Vec2): number {
  let winding = 0;
  const n = polygon.length;
  for (let i = 0; i < n; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    if (!a || !b) continue;
    if (a.y <= p.y) {
      if (b.y > p.y && isLeft(a, b, p) > 0) winding++;
    } else if (b.y <= p.y && isLeft(a, b, p) < 0) {
      winding--;
    }
  }
  return winding;
}

/** Birden çok konturdan oluşan şeklin içinde mi? Konturlar birlikte değerlendirilir. */
export function pointInPolygons(
  polygons: readonly (readonly Vec2[])[],
  p: Vec2,
  rule: FillRule,
): boolean {
  let winding = 0;
  for (const polygon of polygons) winding += windingNumber(polygon, p);
  // Sarım sayısının tek/çift olması, kesişme sayısının tek/çift olmasıyla aynıdır.
  return rule === "nonzero" ? winding !== 0 : Math.abs(winding) % 2 === 1;
}
