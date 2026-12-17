import { distance, type Vec2 } from "@kare/geometry";
import { turnAt } from "./tools/pencil";

// Raster fırçasının izini yumuşatma. Fare konumu ekran pikseline yuvarlanır ve el titrer; ham
// noktalar düz çizgiyle birleşince ikisi de resme geçer. İz önce eğriyle (Catmull–Rom) eşit
// aralıklı örneklenir, sonra çizgi boyunca Gauss ortalaması alınır. Uçlar ve keskin köşeler
// yerinde kalır.

/** İzin bir örneği: konum ve o andaki kalem değerleri. */
export interface StrokeSample extends Vec2 {
  readonly pressure?: number;
  readonly tilt?: number;
}

/** Çıkan örneklerin aralığı, ekran pikseli. */
const SPACING_PX = 2;
/** Ortalamanın yayılımı: kısa titreşimler söner, elin çizdiği biçim kalır. */
const SIGMA_PX = 10;
/** Köşe arama penceresi (ekran pikseli) ve keskin sayılan dönüş (derece). */
const CORNER_WINDOW_PX = 10;
const CORNER_ANGLE = 75;
/** Dönüşün bu kadarı pencerenin yarısında olmalı: dar kıvrım yayılır, köşe bir yerde toplanır. */
const CORNER_SHARP = 60;

type Values = [x: number, y: number, pressure: number, tilt: number];

const mix = (a: Values, b: Values, t: number) =>
  a.map((v, k) => v + ((b[k] ?? 0) - v) * t) as Values;

/** Dört nokta arasında merkezcil Catmull–Rom; ilmek ve taşma yapmaz. */
function curveAt(p: readonly [Values, Values, Values, Values], t: number): Values {
  const knot = (a: Values, b: Values) =>
    Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const [p0, p1, p2, p3] = p;
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const a1 = mix(p0, p1, u / t1);
  const a2 = mix(p1, p2, (u - t1) / (t2 - t1));
  const a3 = mix(p2, p3, (u - t2) / (t3 - t2));
  return mix(mix(a1, a2, u / t2), mix(a2, a3, (u - t1) / (t3 - t1)), (u - t1) / (t2 - t1));
}

/** Uçları sabit bir parçayı eşit aralıklı örnekler. */
function resample(points: readonly Values[], spacing: number): Values[] {
  const dense: Values[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i] as Values;
    const b = points[i + 1] as Values;
    // Uçlarda komşu yerine uzatılmış nokta.
    const before = points[i - 1] ?? mix(a, b, -1);
    const after = points[i + 2] ?? mix(b, a, -1);
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (spacing / 2)));
    for (let k = 0; k < n; k++) dense.push(curveAt([before, a, b, after], k / n));
  }
  const end = points.at(-1);
  if (end) dense.push(end);
  // Eğri boyunca eşit aralık: ortalamanın genişliği her yerde aynı olsun.
  const lengths = [0];
  for (let i = 1; i < dense.length; i++) {
    const [a, b] = [dense[i - 1] as Values, dense[i] as Values];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths.at(-1) ?? 0;
  const count = Math.max(1, Math.round(total / spacing));
  const out: Values[] = [];
  let j = 0;
  for (let k = 0; k <= count; k++) {
    const at = (total * k) / count;
    while (j + 2 < dense.length && (lengths[j + 1] ?? 0) < at) j++;
    const from = lengths[j] ?? 0;
    const span = (lengths[j + 1] ?? from) - from;
    const a = dense[j] as Values;
    out.push(mix(a, dense[j + 1] ?? a, span > 0 ? Math.min(1, (at - from) / span) : 0));
  }
  return out;
}

/**
 * Parçanın ortalaması. Uçların ötesi, uca göre simetrik uzatılır: uç yerinden oynamaz ama yanındaki
 * örnekler de tam pencereyle yumuşar (daralan pencere uçlarda minik kıvrımlar bırakıyordu).
 */
function average(points: readonly Values[], sigma: number): Values[] {
  const last = points.length - 1;
  const reach = Math.min(Math.ceil(sigma * 2.5), last);
  const weights = Array.from({ length: reach + 1 }, (_, k) =>
    Math.exp(-(k * k) / (2 * sigma * sigma)),
  );
  const total = weights.reduce((sum, w, k) => sum + (k === 0 ? w : 2 * w), 0);
  const at = (i: number, k: number): number => {
    if (i < 0) return 2 * (points[0]?.[k] ?? 0) - (points[-i]?.[k] ?? 0);
    if (i > last) return 2 * (points[last]?.[k] ?? 0) - (points[2 * last - i]?.[k] ?? 0);
    return points[i]?.[k] ?? 0;
  };
  return points.map(
    (p, i) =>
      p.map((v, k) => {
        let sum = v * (weights[0] ?? 1);
        for (let d = 1; d <= reach; d++) sum += (weights[d] ?? 0) * (at(i - d, k) + at(i + d, k));
        return sum / total;
      }) as Values,
  );
}

/**
 * Titremeyi süzer, biçimi küçültmez: tek ortalama küçük kıvrımları içeri çeker; ortalamanın
 * ortalamasından çıkan fark bunu geri verir (2·G − G²).
 */
function smooth(points: readonly Values[], sigma: number): Values[] {
  const once = average(points, sigma);
  const twice = average(once, sigma);
  return once.map((a, i) => a.map((v, k) => 2 * v - (twice[i]?.[k] ?? v)) as Values);
}

/** Keskin dönüş yapılan örnekler: her dönüşün en sert yeri. */
function corners(path: readonly StrokeSample[], window: number): number[] {
  const out: number[] = [];
  let best = -1;
  let bestTurn = CORNER_ANGLE;
  for (let i = 1; i < path.length - 1; i++) {
    const turn = turnAt(path, i, window);
    const near = best >= 0 && distance(path[best] as Vec2, path[i] as Vec2) <= window;
    if (best >= 0 && !near) {
      out.push(best);
      best = -1;
      bestTurn = CORNER_ANGLE;
    }
    if (turn > bestTurn && turnAt(path, i, window / 2) > CORNER_SHARP) {
      best = i;
      bestTurn = turn;
    }
  }
  if (best >= 0) out.push(best);
  return out;
}

/** İzi yumuşatır; `pixel` bir ekran pikselinin izin birimindeki karşılığı. */
export function smoothStroke(raw: readonly StrokeSample[], pixel: number): StrokeSample[] {
  const path = raw.filter((p, i) => i === 0 || distance(p, raw[i - 1] as Vec2) > 1e-6);
  if (path.length < 3 || !(pixel > 0)) return path;
  const hasPressure = path.some((p) => p.pressure !== undefined);
  const hasTilt = path.some((p) => p.tilt !== undefined);
  const values = path.map((p): Values => [p.x, p.y, p.pressure ?? 0.5, p.tilt ?? 0]);
  const breaks = [0, ...corners(path, CORNER_WINDOW_PX * pixel), path.length - 1];
  const out: Values[] = [];
  for (let k = 1; k < breaks.length; k++) {
    const part = values.slice(breaks[k - 1], (breaks[k] ?? 0) + 1);
    if (part.length < 2) continue;
    const curve = smooth(resample(part, SPACING_PX * pixel), SIGMA_PX / SPACING_PX);
    out.push(...(out.length > 0 ? curve.slice(1) : curve));
  }
  return out.map(([x, y, pressure, tilt]) => ({
    x,
    y,
    ...(hasPressure ? { pressure: Math.min(1, Math.max(0, pressure)) } : {}),
    ...(hasTilt ? { tilt: Math.min(1, Math.max(0, tilt)) } : {}),
  }));
}
