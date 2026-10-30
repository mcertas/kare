import type { Vec2 } from "./vec2";

/**
 * 2D afin dönüşüm matrisi, Canvas `setTransform(a, b, c, d, e, f)` sırasıyla:
 *
 *   | a c e |
 *   | b d f |
 *   | 0 0 1 |
 */
export type Mat2D = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export const IDENTITY: Mat2D = [1, 0, 0, 1, 0, 0];

export function translation(tx: number, ty: number): Mat2D {
  return [1, 0, 0, 1, tx, ty];
}

export function scaling(sx: number, sy: number = sx): Mat2D {
  return [sx, 0, 0, sy, 0, 0];
}

export function rotation(radians: number): Mat2D {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [cos, sin, -sin, cos, 0, 0];
}

/** `m × n`: önce `n`, sonra `m` uygulanır. */
export function multiply(m: Mat2D, n: Mat2D): Mat2D {
  const [ma, mb, mc, md, me, mf] = m;
  const [na, nb, nc, nd, ne, nf] = n;
  return [
    ma * na + mc * nb,
    mb * na + md * nb,
    ma * nc + mc * nd,
    mb * nc + md * nd,
    ma * ne + mc * nf + me,
    mb * ne + md * nf + mf,
  ];
}

/** Tersi alınamayan (sıfır ölçekli) matris için `null` döner. */
export function invert(m: Mat2D): Mat2D | null {
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return null;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export function transformPoint(m: Mat2D, p: Vec2): Vec2 {
  const [a, b, c, d, e, f] = m;
  return { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f };
}
