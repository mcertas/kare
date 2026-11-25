import {
  cubicLength,
  flattenCubic,
  splitCubic,
  transformPoint,
  type Cubic,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import type { Contour, PathPoint } from "./document";
import type { Id } from "./ids";
import { segmentCount, segmentCubic, segmentEnds } from "./path";
import { hasVariableWidth, widthAt } from "./stroke";

// Yol izleme (Follow path) ve çizgi açılması (Stroke exposure) için kontur uzunluğu hesapları.

/** Yolun bir noktası ve oradaki yön (radyan). */
export interface PathPose {
  readonly point: Vec2;
  readonly angle: number;
}

/** Yolun uzunluğa göre örneklenmesi (v2.15): yol kısıtı ve yol izleme kullanır. */
export interface PathSampler {
  /** Yolun uzunluğu (matrisin koordinatında). */
  readonly length: number;
  readonly closed: boolean;
  /**
   * Baştan `distance` uzaklıktaki nokta ve yön. Açık yolda uçlara sabitlenir, kapalı yolda
   * sarar.
   */
  at(distance: number): PathPose;
}

/** Konturu `matrix` ile taşınmış, düzleştirilmiş yol olarak örnekler; yol yoksa `null`. */
export function pathSampler(contour: Contour, matrix: Mat2D): PathSampler | null {
  const points: Vec2[] = [];
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    const flat = flattenCubic(segmentCubic(ends.a, ends.b), 24);
    points.push(...(points.length > 0 ? flat.slice(1) : flat));
  }
  const world = points.map((p) => transformPoint(matrix, p));
  if (world.length < 2) return null;
  const lengths = [0];
  for (let i = 1; i < world.length; i++) {
    const a = world[i - 1] as Vec2;
    const b = world[i] as Vec2;
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = lengths.at(-1) ?? 0;
  const closed = contour.closed;
  return {
    length: total,
    closed,
    at(distance: number): PathPose {
      if (total <= 0) return { point: world[0] as Vec2, angle: 0 };
      const target = closed
        ? ((distance % total) + total) % total
        : Math.min(total, Math.max(0, distance));
      let i = 1;
      while (i < world.length - 1 && (lengths[i] ?? 0) < target) i++;
      const a = world[i - 1] as Vec2;
      const b = world[i] as Vec2;
      const span = (lengths[i] ?? 0) - (lengths[i - 1] ?? 0);
      const f = span > 0 ? (target - (lengths[i - 1] ?? 0)) / span : 0;
      return {
        point: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f },
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    },
  };
}

/**
 * Konturun dünya koordinatındaki yolu boyunca `progress` (0–1) kadar ilerlemiş nokta ve yön.
 * Uzunluğa göre ölçülür (eşit ilerleme eşit mesafe). Açık yolda 0–1 dışı uçlara sabitlenir,
 * kapalı yolda sarar (1,25 = bir tur + çeyrek).
 */
export function pathPose(contour: Contour, matrix: Mat2D, progress: number): PathPose | null {
  const sampler = pathSampler(contour, matrix);
  if (!sampler) return null;
  const t = contour.closed ? ((progress % 1) + 1) % 1 : Math.min(1, Math.max(0, progress));
  return sampler.at(t * sampler.length);
}

/** Kübik eğrinin uzunluk oranındaki parametresi (yaklaşık; ikiye bölmeyle). */
function cubicParamAt(c: Cubic, fraction: number, length: number): number {
  if (fraction <= 0) return 0;
  if (fraction >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 20; k++) {
    const mid = (lo + hi) / 2;
    if (cubicLength(splitCubic(c, mid)[0]) < fraction * length) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const point = (
  id: Id,
  p: Vec2,
  handleIn: Vec2,
  handleOut: Vec2,
  width: number | undefined,
): PathPoint => ({
  id,
  x: p.x,
  y: p.y,
  mode: "corner",
  handleIn,
  handleOut,
  ...(width !== undefined ? { width } : {}),
});

const minus = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * Konturun uzunluğunun `start`–`end` (0–1) arasındaki parçası, açık kontur olarak. Kapalı
 * kontur ilk noktasından başlayan açık yol gibi ölçülür. Kesim noktaları yeni noktalardır
 * (baştaki kesim, kesilen parçanın başlangıç noktasının kimliğini alır; gizli kenarlar
 * korunur). Boş parça `null`.
 */
export function trimContour(contour: Contour, start: number, end: number): Contour | null {
  const from = Math.min(1, Math.max(0, start));
  const to = Math.min(1, Math.max(0, end));
  if (to <= from) return null;
  if (from <= 0 && to >= 1) return contour;
  const segments: { a: PathPoint; b: PathPoint; cubic: Cubic; length: number; index: number }[] =
    [];
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    const cubic = segmentCubic(ends.a, ends.b);
    segments.push({ ...ends, cubic, length: cubicLength(cubic), index: i });
  }
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  if (total <= 0 || segments.length === 0) return null;

  // Uzunluk konumunu (parça sırası, parça içi parametre) olarak bul.
  const locate = (fraction: number) => {
    let walked = 0;
    for (const [k, s] of segments.entries()) {
      if (walked + s.length >= fraction * total || k === segments.length - 1) {
        const local = s.length > 0 ? (fraction * total - walked) / s.length : 0;
        return { k, t: cubicParamAt(s.cubic, local, s.length) };
      }
      walked += s.length;
    }
    return { k: segments.length - 1, t: 1 };
  };
  const variable = hasVariableWidth(contour);
  const first = locate(from);
  const last = locate(to);
  const out: PathPoint[] = [];
  for (let k = first.k; k <= last.k; k++) {
    const s = segments[k];
    if (!s) continue;
    const t0 = k === first.k ? first.t : 0;
    const t1 = k === last.k ? last.t : 1;
    // Parçanın [t0, t1] arası: önce t1'de, sonra (yeniden ölçeklenmiş) t0'da böl.
    const head = splitCubic(s.cubic, t1)[0];
    const piece = t1 > 0 ? splitCubic(head, t0 / t1)[1] : head;
    const [p0, c1, c2, p3] = piece;
    const startWidth = variable ? widthAt(contour, s.index, t0) : undefined;
    const endWidth = variable ? widthAt(contour, s.index, t1) : undefined;
    const previous = out.at(-1);
    if (previous) {
      // Önceki parçanın sonu bu parçanın başıdır: çıkış kolunu ekle.
      out[out.length - 1] = { ...previous, handleOut: minus(c1, p0) };
    } else {
      out.push(point(s.a.id, p0, { x: 0, y: 0 }, minus(c1, p0), startWidth));
    }
    const endId = t1 >= 1 ? s.b.id : `${s.b.id}~cut`;
    // Kapalı konturun ilk noktası sonda yeniden gelir; kimliği tekil olsun.
    const id = out.some((p) => p.id === endId) ? `${endId}~end` : endId;
    out.push(point(id, p3, minus(c2, p3), { x: 0, y: 0 }, endWidth));
  }
  if (out.length < 2) return null;
  const kept = new Set(out.map((p) => p.id));
  const hidden = contour.hiddenEdges?.filter((id) => kept.has(id));
  const { hiddenEdges: _drop, ...rest } = contour;
  void _drop;
  return {
    ...rest,
    points: out,
    closed: false,
    ...(hidden && hidden.length > 0 ? { hiddenEdges: hidden } : {}),
  };
}
