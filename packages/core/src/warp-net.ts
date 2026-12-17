import { invert, multiply, type Mat2D, type Vec2 } from "@kare/geometry";
import type { WarpNet } from "./document";
import type { Id } from "./ids";

// Çizilen warp ağı (ADR 0089): kullanıcının resmin üstüne koyduğu noktalar ve çizgiler.
// Noktalar, çizgiler korunarak üçgenlenir; her üçgenin içi doğrusal bükülür. Ağın dışında
// çizgiler birlikte etkir: her çizgi çevresini kendisiyle döndürüp taşır, yakındaki baskındır.
// Böylece kolun ortasından geçen tek bir çizgi de kolu büker ve hiçbir yer yırtılmaz.

type Triangle = readonly [number, number, number];
type Edge = readonly [number, number];

const cross = (a: Vec2, b: Vec2, c: Vec2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** `a–b` ile `c–d` uçları dışında kesişiyor mu? */
export function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}

/** Noktaların Delaunay üçgenleri (Bowyer–Watson). Hepsi bir doğru üstündeyse boş. */
function delaunay(points: readonly Vec2[]): Triangle[] {
  const n = points.length;
  if (n < 3) return [];
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const size = Math.max(x1 - x0, y1 - y0);
  if (size <= 0) return [];
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const far = size * 1000;
  const all = [
    ...points,
    { x: cx - far, y: cy - far },
    { x: cx + far, y: cy - far },
    { x: cx, y: cy + far },
  ];
  const at = (i: number) => all[i] as Vec2;
  interface Circle {
    readonly t: Triangle;
    readonly x: number;
    readonly y: number;
    readonly r: number;
  }
  const circle = (t: Triangle): Circle | null => {
    const [a, b, c] = t.map(at) as [Vec2, Vec2, Vec2];
    const d = 2 * cross(a, b, c);
    if (Math.abs(d) < size * size * 1e-9) return null;
    const bx = b.x - a.x;
    const by = b.y - a.y;
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const bb = bx * bx + by * by;
    const dd = dx * dx + dy * dy;
    const ux = (dy * bb - by * dd) / d;
    const uy = (bx * dd - dx * bb) / d;
    return { t, x: a.x + ux, y: a.y + uy, r: ux * ux + uy * uy };
  };
  let triangles = [circle([n, n + 1, n + 2])].filter((c) => c !== null);
  for (let i = 0; i < n; i++) {
    const p = at(i);
    const open = new Map<string, Edge>();
    const keep: Circle[] = [];
    for (const c of triangles) {
      if ((p.x - c.x) ** 2 + (p.y - c.y) ** 2 >= c.r * (1 - 1e-12)) {
        keep.push(c);
        continue;
      }
      for (const [a, b] of sides(c.t)) {
        // İki kötü üçgenin ortak kenarı düşer; kalanlar boşluğun sınırıdır.
        if (!open.delete(`${b},${a}`)) open.set(`${a},${b}`, [a, b]);
      }
    }
    for (const [a, b] of open.values()) {
      const c = circle([a, b, i]);
      if (c) keep.push(c);
    }
    triangles = keep;
  }
  return triangles.map((c) => c.t).filter((t) => t.every((i) => i < n));
}

const sides = ([a, b, c]: Triangle): Edge[] => [
  [a, b],
  [b, c],
  [c, a],
];
const keyOf = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);

/** Üçgenleme; çizilen çizgilerin her biri bir üçgen kenarı olur (kenar çevirerek). */
export function triangulate(points: readonly Vec2[], edges: readonly Edge[]): Triangle[] {
  const triangles = delaunay(points);
  const at = (i: number) => points[i] as Vec2;
  for (const [a, b] of edges) {
    // Her çevirme kesişen kenarları azaltır; sınır, bozuk veride takılmasın diye.
    for (let guard = 0; guard < 500; guard++) {
      const owners = new Map<string, { edge: Edge; own: number[] }>();
      triangles.forEach((t, k) => {
        for (const edge of sides(t)) {
          const key = keyOf(...edge);
          const entry = owners.get(key) ?? { edge, own: [] };
          entry.own.push(k);
          owners.set(key, entry);
        }
      });
      if (owners.has(keyOf(a, b))) break;
      const crossing = [...owners.values()].filter(
        ({ edge: [p, q], own }) => own.length === 2 && segmentsCross(at(a), at(b), at(p), at(q)),
      );
      const flips = crossing.flatMap(({ edge: [p, q], own: [k = 0, l = 0] }) => {
        const opposite = (i: number) => triangles[i]?.find((v) => v !== p && v !== q) ?? -1;
        const [r, s] = [opposite(k), opposite(l)];
        // Yalnızca dışbükey dörtgenin köşegeni çevrilir.
        if (r < 0 || s < 0 || !segmentsCross(at(p), at(q), at(r), at(s))) return [];
        const still = segmentsCross(at(a), at(b), at(r), at(s));
        return [{ p, q, r, s, k, l, still }];
      });
      const flip = flips.find((f) => !f.still) ?? flips[guard % Math.max(1, flips.length)];
      if (!flip) break;
      triangles[flip.k] = [flip.r, flip.s, flip.p];
      triangles[flip.l] = [flip.s, flip.r, flip.q];
    }
  }
  // Hepsi aynı yönde; yassı üçgen bükülemez.
  return triangles.flatMap((t): Triangle[] => {
    const area = cross(at(t[0]), at(t[1]), at(t[2]));
    if (Math.abs(area) < 1e-9) return [];
    return [area > 0 ? t : [t[0], t[2], t[1]]];
  });
}

interface NetShape {
  readonly rest: readonly Vec2[];
  readonly triangles: readonly { readonly t: Triangle; readonly inverse: Mat2D }[];
  /** Ağın dış kenarları; üçgen yoksa çizgilerin kendisi. */
  readonly lines: readonly Edge[];
}

/** Dinlenme ağı kareyle değişmez: üçgenleme ağ başına bir kez yapılır. */
const shapes = new WeakMap<WarpNet, NetShape>();

/** Birim üçgenden `a, b, c` üçgenine. */
const frame = (a: Vec2, b: Vec2, c: Vec2): Mat2D => [
  b.x - a.x,
  b.y - a.y,
  c.x - a.x,
  c.y - a.y,
  a.x,
  a.y,
];

function netShape(net: WarpNet): NetShape {
  const cached = shapes.get(net);
  if (cached) return cached;
  const rest = net.points.map((p) => ({ x: p.restX, y: p.restY }));
  const index = new Map<Id, number>(net.points.map((p, i) => [p.id, i]));
  const edges = net.edges.flatMap(([a, b]): Edge[] => {
    const i = index.get(a);
    const j = index.get(b);
    return i === undefined || j === undefined || i === j ? [] : [[i, j]];
  });
  const triangles = triangulate(rest, edges).flatMap((t) => {
    const [a, b, c] = t.map((i) => rest[i]) as [Vec2, Vec2, Vec2];
    const inverse = invert(frame(a, b, c));
    return inverse ? [{ t, inverse }] : [];
  });
  const uses = new Map<string, { edge: Edge; count: number }>();
  for (const { t } of triangles) {
    for (const edge of sides(t)) {
      const key = keyOf(...edge);
      uses.set(key, { edge, count: (uses.get(key)?.count ?? 0) + 1 });
    }
  }
  const border = [...uses.values()].filter((u) => u.count === 1).map((u) => u.edge);
  const shape = { rest, triangles, lines: border.length > 0 ? border : edges };
  shapes.set(net, shape);
  return shape;
}

/** Bir karede çözülmüş ağ. */
export interface NetField {
  readonly triangles: readonly {
    /** Dinlenme konumundan üçgen içi oranlara ve bükülmüş konuma. */
    readonly inverse: Mat2D;
    readonly map: Mat2D;
  }[];
  readonly lines: readonly { readonly a: Vec2; readonly b: Vec2; readonly map: Mat2D }[];
}

/** Çizgiyi `a–b`'den `a2–b2`'ye taşıyan dönüşüm: boyunca uzar, yana doğru yalnızca döner. */
function lineMap(a: Vec2, b: Vec2, a2: Vec2, b2: Vec2): Mat2D {
  const side = (p: Vec2, q: Vec2, fallback: Vec2): Vec2 => {
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    return l < 1e-9 ? fallback : { x: -(q.y - p.y) / l, y: (q.x - p.x) / l };
  };
  const n = side(a, b, { x: 0, y: 1 });
  const n2 = side(a2, b2, n);
  const from = invert([b.x - a.x, b.y - a.y, n.x, n.y, a.x, a.y]);
  const to: Mat2D = [b2.x - a2.x, b2.y - a2.y, n2.x, n2.y, a2.x, a2.y];
  return from ? multiply(to, from) : [1, 0, 0, 1, a2.x - a.x, a2.y - a.y];
}

/** Ağın `positions` (noktaların bu karedeki yerleri) ile bükümü; kımıldamadıysa `null`. */
export function netField(net: WarpNet, positions: readonly Vec2[]): NetField | null {
  if (positions.length !== net.points.length || net.points.length === 0) return null;
  if (net.points.every((p, i) => positions[i]?.x === p.restX && positions[i]?.y === p.restY)) {
    return null;
  }
  const { rest, triangles, lines } = netShape(net);
  const to = (i: number) => positions[i] as Vec2;
  const moved = lines.map(([i, j]) => {
    const a = rest[i] as Vec2;
    const b = rest[j] as Vec2;
    return { a, b, map: lineMap(a, b, to(i), to(j)) };
  });
  return {
    triangles: triangles.map(({ t: [a, b, c], inverse }) => ({
      inverse,
      map: multiply(frame(to(a), to(b), to(c)), inverse),
    })),
    // Henüz çizgisi olmayan noktalar yalnızca taşır.
    lines:
      moved.length > 0
        ? moved
        : rest.map((a, i) => ({
            a,
            b: a,
            map: [1, 0, 0, 1, to(i).x - a.x, to(i).y - a.y] as Mat2D,
          })),
  };
}

function distanceSquared(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l));
  return (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2;
}

/** `p`'de bükümün yerel afin yaklaşımı; `p`'yi tam bükülmüş yerine taşır. */
export function netAffine(field: NetField, p: Vec2): Mat2D {
  const edge = -1e-9;
  for (const { inverse: m, map } of field.triangles) {
    const u = m[0] * p.x + m[2] * p.y + m[4];
    const v = m[1] * p.x + m[3] * p.y + m[5];
    if (u >= edge && v >= edge && u + v <= 1 - edge) return map;
  }
  const sum = [0, 0, 0, 0, 0, 0];
  let total = 0;
  for (const { a, b, map } of field.lines) {
    const d = distanceSquared(p, a, b);
    // Çizginin üstündeki nokta onunla gider.
    if (d < 1e-12) return map;
    const w = 1 / (d * d);
    total += w;
    map.forEach((value, k) => (sum[k] = (sum[k] ?? 0) + value * w));
  }
  if (!(total > 0) || !Number.isFinite(total)) return [1, 0, 0, 1, 0, 0];
  return sum.map((value) => value / total) as unknown as Mat2D;
}
