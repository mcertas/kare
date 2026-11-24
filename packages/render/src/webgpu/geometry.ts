import {
  isStraight,
  segmentCount,
  segmentEnds,
  type Contour,
  type ResolvedLayer,
  type ResolvedScene,
} from "@kare/core";
import type { Mat2D, Vec2 } from "@kare/geometry";

// WebGPU çizicisinin geometrisi (v2.8, ADR 0051). DOM'suz: eğriler cihaz pikselinde çokgene
// çevrilir, dolgular üçgen yelpazesiyle şablon (stencil) tamponuna yazılır, çizgiler üçgenlere
// dökülür (parçalar dörtgen, birleşimler ve uçlar yuvarlak). Kapsama ve sıra aynen Canvas2D gibi.

/** Eğrinin çokgene çevrilirken sapabileceği en büyük uzaklık, cihaz pikseli. */
export const FLATTEN_TOLERANCE = 0.2;

/** Büyüyen Float32 dizisi (her karede yeniden kullanılır). */
export class FloatList {
  data: Float32Array;
  length = 0;

  constructor(capacity = 1024) {
    this.data = new Float32Array(capacity);
  }

  reset() {
    this.length = 0;
  }

  reserve(extra: number) {
    const need = this.length + extra;
    if (need <= this.data.length) return;
    let size = this.data.length * 2;
    while (size < need) size *= 2;
    const next = new Float32Array(size);
    next.set(this.data.subarray(0, this.length));
    this.data = next;
  }

  push2(x: number, y: number) {
    this.reserve(2);
    this.data[this.length++] = x;
    this.data[this.length++] = y;
  }

  push(...values: number[]) {
    this.reserve(values.length);
    for (const v of values) this.data[this.length++] = v;
  }
}

/** Cihaz pikseli cinsinden kutu. */
export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** `list` içindeki `[from, to)` aralığındaki (x, y) çiftlerinin kutusu; boşsa `null`. */
export function boundsOf(list: FloatList, from: number, to: number): Box | null {
  if (to <= from) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const d = list.data;
  for (let i = from; i < to; i += 2) {
    const x = d[i] ?? 0;
    const y = d[i + 1] ?? 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/** Matrisin bir birimi en çok kaç birime büyüttüğü (çizgi düzleştirme toleransı için). */
export function matrixScale(m: Mat2D): number {
  return Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])) || 1;
}

const tx = (m: Mat2D, x: number, y: number) => m[0] * x + m[2] * y + m[4];
const ty = (m: Mat2D, x: number, y: number) => m[1] * x + m[3] * y + m[5];

/**
 * Kübik bezier'i `out`'a nokta dizisi olarak ekler (ilk nokta hariç). Bölüm sayısı ikinci
 * farklardan: hata ≤ M / (8 n²), M ≤ 6 · en büyük ikinci fark.
 */
function flattenCubicInto(
  out: number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  tolerance: number,
) {
  const ddx = Math.max(Math.abs(x0 - 2 * x1 + x2), Math.abs(x1 - 2 * x2 + x3));
  const ddy = Math.max(Math.abs(y0 - 2 * y1 + y2), Math.abs(y1 - 2 * y2 + y3));
  const dd = Math.hypot(ddx, ddy);
  const n = Math.min(256, Math.max(1, Math.ceil(Math.sqrt((0.75 * dd) / tolerance))));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    out.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3);
  }
}

/**
 * Konturu `m` ile dönüştürüp çokgen noktalarına çevirir (x, y, x, y…). Kapalı konturda son nokta
 * ilk noktaya eşitse atılır. Afin dönüşüm bezier'i korur: denetim noktaları dönüştürülür.
 */
export function flattenContour(contour: Contour, m: Mat2D, tolerance: number): number[] {
  const first = contour.points[0];
  if (!first) return [];
  const out: number[] = [tx(m, first.x, first.y), ty(m, first.x, first.y)];
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    const { a, b } = ends;
    const bx = tx(m, b.x, b.y);
    const by = ty(m, b.x, b.y);
    if (isStraight(a, b)) {
      out.push(bx, by);
      continue;
    }
    const c1x = a.x + a.handleOut.x;
    const c1y = a.y + a.handleOut.y;
    const c2x = b.x + b.handleIn.x;
    const c2y = b.y + b.handleIn.y;
    flattenCubicInto(
      out,
      out[out.length - 2] ?? 0,
      out[out.length - 1] ?? 0,
      tx(m, c1x, c1y),
      ty(m, c1x, c1y),
      tx(m, c2x, c2y),
      ty(m, c2x, c2y),
      bx,
      by,
      tolerance,
    );
  }
  if (contour.closed && out.length >= 4) {
    const n = out.length;
    if (
      Math.abs((out[n - 2] ?? 0) - (out[0] ?? 0)) < 1e-9 &&
      Math.abs((out[n - 1] ?? 0) - (out[1] ?? 0)) < 1e-9
    ) {
      out.length = n - 2;
    }
  }
  return out;
}

/** Çokgeni (x, y…) üçgen yelpazesi olarak ekler: şablon tamponu için (sarım kuralı ayrı). */
export function pushFan(out: FloatList, polygon: readonly number[]) {
  const n = polygon.length / 2;
  if (n < 3) return;
  const x0 = polygon[0] ?? 0;
  const y0 = polygon[1] ?? 0;
  out.reserve((n - 2) * 6);
  const d = out.data;
  for (let i = 1; i < n - 1; i++) {
    d[out.length++] = x0;
    d[out.length++] = y0;
    d[out.length++] = polygon[i * 2] ?? 0;
    d[out.length++] = polygon[i * 2 + 1] ?? 0;
    d[out.length++] = polygon[i * 2 + 2] ?? 0;
    d[out.length++] = polygon[i * 2 + 3] ?? 0;
  }
}

/** Dönüştürülmüş üçgen ekler. */
function tri(
  out: FloatList,
  m: Mat2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
  out.reserve(6);
  const d = out.data;
  d[out.length++] = tx(m, ax, ay);
  d[out.length++] = ty(m, ax, ay);
  d[out.length++] = tx(m, bx, by);
  d[out.length++] = ty(m, bx, by);
  d[out.length++] = tx(m, cx, cy);
  d[out.length++] = ty(m, cx, cy);
}

/** `(px, py)` merkezli, `(vx, vy)` yarıçap vektöründen başlayıp `sweep` açısı kadar dilim. */
function arc(
  out: FloatList,
  m: Mat2D,
  px: number,
  py: number,
  vx: number,
  vy: number,
  sweep: number,
  step: number,
) {
  const k = Math.max(1, Math.ceil(Math.abs(sweep) / step));
  const da = sweep / k;
  const cos = Math.cos(da);
  const sin = Math.sin(da);
  let ax = vx;
  let ay = vy;
  for (let j = 0; j < k; j++) {
    const bx = ax * cos - ay * sin;
    const by = ax * sin + ay * cos;
    tri(out, m, px, py, px + ax, py + ay, px + bx, py + by);
    ax = bx;
    ay = by;
  }
}

/**
 * Sabit kalınlıklı çizgiyi üçgenlere döker (Canvas2D `lineJoin = lineCap = "round"`).
 * `points` katman koordinatında (düzleştirilmiş), `m` katmandan cihaz pikseline. Üçgenler üst
 * üste binebilir; şablon tamponunda birleşim (union) olarak kullanılır.
 */
export function strokePolyline(
  out: FloatList,
  points: readonly number[],
  closed: boolean,
  width: number,
  m: Mat2D,
  tolerance: number,
) {
  const r = width / 2;
  if (r <= 0) return;
  // Ardışık aynı noktalar atılır.
  const p: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] ?? 0;
    const y = points[i + 1] ?? 0;
    const n = p.length;
    if (n >= 2 && Math.abs((p[n - 2] ?? 0) - x) < 1e-9 && Math.abs((p[n - 1] ?? 0) - y) < 1e-9) {
      continue;
    }
    p.push(x, y);
  }
  if (closed && p.length >= 4) {
    const n = p.length;
    if (
      Math.abs((p[n - 2] ?? 0) - (p[0] ?? 0)) < 1e-9 &&
      Math.abs((p[n - 1] ?? 0) - (p[1] ?? 0)) < 1e-9
    ) {
      p.length = n - 2;
    }
  }
  const count = p.length / 2;
  // Yay dilimlerinin açısı: kirişin sapması toleransı geçmesin.
  const step = r > tolerance ? 2 * Math.acos(1 - tolerance / r) : Math.PI / 2;
  if (count === 0) return;
  if (count === 1) {
    // Sıfır uzunluklu yol: yuvarlak uçlar bir nokta bırakır.
    if (!closed) arc(out, m, p[0] ?? 0, p[1] ?? 0, r, 0, 2 * Math.PI, step);
    return;
  }
  const segments = closed && count > 2 ? count : count - 1;
  const nx: number[] = [];
  const ny: number[] = [];
  for (let i = 0; i < segments; i++) {
    const ax = p[i * 2] ?? 0;
    const ay = p[i * 2 + 1] ?? 0;
    const j = (i + 1) % count;
    const bx = p[j * 2] ?? 0;
    const by = p[j * 2 + 1] ?? 0;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (-(by - ay) / len) * r;
    const uy = ((bx - ax) / len) * r;
    nx.push(ux);
    ny.push(uy);
    tri(out, m, ax + ux, ay + uy, ax - ux, ay - uy, bx + ux, by + uy);
    tri(out, m, bx + ux, by + uy, ax - ux, ay - uy, bx - ux, by - uy);
  }
  // Birleşimler: dış taraftaki boşluk yayla doldurulur.
  const join = (vertex: number, before: number, after: number) => {
    const ax = nx[before] ?? 0;
    const ay = ny[before] ?? 0;
    const bx = nx[after] ?? 0;
    const by = ny[after] ?? 0;
    const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    if (Math.abs(turn) < 1e-6) return;
    const sign = turn > 0 ? -1 : 1;
    arc(out, m, p[vertex * 2] ?? 0, p[vertex * 2 + 1] ?? 0, sign * ax, sign * ay, turn, step);
  };
  for (let i = 1; i < segments; i++) join(i, i - 1, i);
  if (closed && count > 2) {
    join(0, segments - 1, 0);
    return;
  }
  // Uçlar: yarım daireler.
  const sx = nx[0] ?? 0;
  const sy = ny[0] ?? 0;
  arc(out, m, p[0] ?? 0, p[1] ?? 0, sx, sy, Math.PI, step);
  const last = segments - 1;
  const ex = nx[last] ?? 0;
  const ey = ny[last] ?? 0;
  arc(out, m, p[(count - 1) * 2] ?? 0, p[(count - 1) * 2 + 1] ?? 0, -ex, -ey, Math.PI, step);
}

/** Konturu katman koordinatında düzleştirir (çizgi için; tolerans katman birimine çevrilir). */
export function flattenInLayer(contour: Contour, m: Mat2D, tolerance: number): number[] {
  return flattenContour(contour, [1, 0, 0, 1, 0, 0], tolerance / matrixScale(m));
}

/** Noktaları dönüştürür (çokgen yelpazesi için). */
export function transformPolygon(polygon: readonly Vec2[], m: Mat2D): number[] {
  const out: number[] = [];
  for (const q of polygon) out.push(tx(m, q.x, q.y), ty(m, q.x, q.y));
  return out;
}

const isContainer = (layer: ResolvedLayer) =>
  layer.kind === "group" ||
  layer.kind === "bone" ||
  layer.kind === "switch" ||
  layer.kind === "warp";

/**
 * WebGPU çizicisinin bu sahneyi (henüz) çizemediği özellik; çizebiliyorsa `null`. Bu özellikler
 * Canvas2D ile çizilir (v2.8 1. bölüm: yalıtım isteyen efektler, karışım modları, maske, yama,
 * metin, not ve onion skin; 2. bölümde eklenecek).
 */
export function unsupportedFeature(
  scene: ResolvedScene,
  options: { readonly editor: boolean; readonly ghosts: number },
): string | null {
  if (options.ghosts > 0) return "onion skin";
  const children = new Map<string | null, ResolvedLayer[]>();
  for (const layer of scene.layers) {
    const list = children.get(layer.parentId);
    if (list) list.push(layer);
    else children.set(layer.parentId, [layer]);
  }
  for (const layer of scene.layers) {
    if (!layer.visible || layer.opacity <= 0) continue;
    if (layer.blend !== "normal") return "blend modes";
    const effects = layer.effects;
    if (effects?.shadow || (effects?.blur ?? 0) > 0 || (effects?.motionBlur ?? 0) > 0) {
      return "layer effects";
    }
    if (isContainer(layer) && layer.opacity < 0.999) return "group opacity";
    if (layer.kind === "group" && layer.mask && (children.get(layer.id)?.length ?? 0) > 0) {
      return "masks";
    }
    if (layer.kind === "vector") {
      if (layer.patch) return "patch layers";
      if (layer.text) return "text";
      if (layer.note && options.editor) return "notes";
    }
  }
  return null;
}
