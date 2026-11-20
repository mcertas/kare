import type { FillRule, Vec2 } from "@kare/geometry";
import { densePolyline, regionContours, ringsRegion } from "./boolean";
import type { Contour, ShapeStyle } from "./document";
import type { Id } from "./ids";
import { resolveAutoHandles } from "./path";
import { strokeOutline } from "./stroke";

// Boşluk kapatan boya kovası (v1.14). Çizgilerle çevrili boş bir alanı bulur:
// 1. Şekillerin dolguları ve çizgileri (kalınlıklarıyla) bir ızgaraya "duvar" olarak çizilir.
// 2. Duvarlar boşluk payı kadar kalınlaştırılır; böylece küçük açıklıklar kapanır.
// 3. Tıklanan hücreden başlayarak (4 komşulu) alan doldurulur; ızgaranın kenarına ulaşırsa alan
//    kapalı değildir.
// 4. Dolgu, duvarları aşmadan aynı pay kadar geri genişletilir ve duvarların içine bir hücre
//    girer (çizginin altında dikiş kalmasın).
// 5. Kenarı "marching squares" ile izlenir; halkalar bölgeye, bölge sadeleştirilmiş konturlara
//    çevrilir (delikler "evenodd").
// Hepsi katman koordinatında ve saf: aynı girdi her zaman aynı sonucu verir.

/** Duvar olarak kullanılan şekil (kayıtlı ya da bu karedeki çözülmüş hali). */
export interface FillBoundaryShape {
  readonly id: Id;
  readonly contours: readonly Contour[];
  readonly style: Pick<ShapeStyle, "fill" | "stroke" | "strokeWidth" | "fillRule">;
}

export interface FillAreaOptions {
  /** Izgara hücresinin boyu (katman birimi); araç genellikle bir ekran pikseli verir. */
  readonly cellSize: number;
  /** Kapatılacak en büyük boşluğun genişliği (katman birimi); 0 = boşluk kapatma yok. */
  readonly gap: number;
  /** Izgaranın en çok hücre sayısı; aşılırsa hücreler büyütülür. */
  readonly maxCells?: number;
}

export interface FillArea {
  /** Kapalı konturlar ("evenodd" ile doldurulmalı). */
  readonly contours: Contour[];
  /** Alana değen en alttaki şeklin kimliği: yeni dolgu bunun hemen altına konur. */
  readonly belowShapeId: Id | null;
}

const DEFAULT_MAX_CELLS = 1_500_000;
/** Çizgisiz ya da ince konturlar da en az bu kadar hücre kalınlığında duvar olur. */
const MIN_WALL_CELLS = 1.5;
/** Sadeleştirme payı, hücre cinsinden. */
const TOLERANCE_CELLS = 1;
const INF = 1e20;

interface Grid {
  readonly x0: number;
  readonly y0: number;
  readonly cell: number;
  readonly w: number;
  readonly h: number;
}

/** Çokgen kümesini ızgaraya çizer; içte kalan hücre merkezleri için `mark` çağrılır. */
function rasterize(
  grid: Grid,
  polygons: readonly (readonly Vec2[])[],
  rule: FillRule,
  mark: (index: number) => void,
) {
  const { x0, y0, cell, w, h } = grid;
  // Her satır için kesişimler: x ve yön (+1 / -1).
  const rows = new Map<number, { x: number; d: number }[]>();
  for (const poly of polygons) {
    const n = poly.length;
    if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const a = poly[i] as Vec2;
      const b = poly[(i + 1) % n] as Vec2;
      if (a.y === b.y) continue;
      const [lo, hi, d] = a.y < b.y ? [a, b, 1] : [b, a, -1];
      // Satır merkezi y = y0 + (j + 0.5) * cell; lo.y <= y < hi.y olan satırlar.
      const jStart = Math.max(0, Math.ceil((lo.y - y0) / cell - 0.5));
      const jEnd = Math.min(h - 1, Math.ceil((hi.y - y0) / cell - 0.5) - 1);
      for (let j = jStart; j <= jEnd; j++) {
        const y = y0 + (j + 0.5) * cell;
        const x = lo.x + ((y - lo.y) / (hi.y - lo.y)) * (hi.x - lo.x);
        let list = rows.get(j);
        if (!list) rows.set(j, (list = []));
        list.push({ x, d });
      }
    }
  }
  for (const [j, list] of rows) {
    list.sort((p, q) => p.x - q.x);
    let winding = 0;
    for (let k = 0; k < list.length - 1; k++) {
      const c = list[k] as { x: number; d: number };
      winding += rule === "evenodd" ? 1 : c.d;
      const inside = rule === "evenodd" ? winding % 2 !== 0 : winding !== 0;
      if (!inside) continue;
      const next = (list[k + 1] as { x: number }).x;
      const iStart = Math.max(0, Math.ceil((c.x - x0) / cell - 0.5));
      const iEnd = Math.min(w - 1, Math.floor((next - x0) / cell - 0.5));
      for (let i = iStart; i <= iEnd; i++) mark(j * w + i);
    }
  }
}

/** Tek boyutlu kare uzaklık dönüşümü (Felzenszwalb–Huttenlocher). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  const cross = (q: number, p: number) =>
    ((f[q] as number) + q * q - ((f[p] as number) + p * p)) / (2 * q - 2 * p);
  for (let q = 1; q < n; q++) {
    let s = cross(q, v[k] as number);
    while (k > 0 && s <= (z[k] as number)) {
      k--;
      s = cross(q, v[k] as number);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while ((z[k + 1] as number) < q) k++;
    const p = v[k] as number;
    d[q] = (q - p) * (q - p) + (f[p] as number);
  }
}

/** `source` hücrelerine kare uzaklık (hücre cinsinden). */
function distanceSquared(source: Uint8Array, w: number, h: number): Float64Array {
  const out = new Float64Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = source[i] ? 0 : INF;
  const size = Math.max(w, h);
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x] as number;
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y] as number;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = out[y * w + x] as number;
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) out[y * w + x] = d[x] as number;
  }
  return out;
}

/**
 * 4 komşulu doldurma: `open` hücrelerinden tohumdan ulaşılanlar. Izgaranın kenarına ulaşırsa
 * `null` (alan kapalı değil).
 */
function flood(
  open: (i: number) => boolean,
  seed: number,
  w: number,
  h: number,
): Uint8Array | null {
  const out = new Uint8Array(w * h);
  const stack: number[] = [seed];
  out[seed] = 1;
  const visit = (n: number) => {
    if (!out[n] && open(n)) {
      out[n] = 1;
      stack.push(n);
    }
  };
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % w;
    const y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return null;
    visit(i - 1);
    visit(i + 1);
    visit(i - w);
    visit(i + w);
  }
  return out;
}

// Marching squares: köşe bitleri sol üst 8, sağ üst 4, sağ alt 2, sol alt 1. Kenarlar
// T(üst) R(sağ) B(alt) L(sol). Eyer durumlarında köşeler ayrı tutulur (4 komşulu doldurmayla
// uyumlu).
type Edge = "T" | "R" | "B" | "L";
const CASES: readonly (readonly [Edge, Edge][])[] = [
  [],
  [["L", "B"]],
  [["B", "R"]],
  [["L", "R"]],
  [["T", "R"]],
  [
    ["T", "R"],
    ["L", "B"],
  ],
  [["T", "B"]],
  [["L", "T"]],
  [["L", "T"]],
  [["T", "B"]],
  [
    ["L", "T"],
    ["B", "R"],
  ],
  [["T", "R"]],
  [["L", "R"]],
  [["B", "R"]],
  [["L", "B"]],
  [],
];

/** Maskenin kenar halkaları, katman koordinatında. */
function traceRings(mask: Uint8Array, grid: Grid): Vec2[][] {
  const { x0, y0, cell, w, h } = grid;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : 0);
  // Noktalar iki katı koordinatla tamsayı: örnek (x, y) → (2x, 2y), kenar ortaları tek.
  const W2 = 2 * w + 3;
  const key = (X: number, Y: number) => (Y + 2) * W2 + (X + 2);
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    const la = links.get(a);
    if (la) la.push(b);
    else links.set(a, [b]);
    const lb = links.get(b);
    if (lb) lb.push(a);
    else links.set(b, [a]);
  };
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const c =
        (at(x, y) ? 8 : 0) |
        (at(x + 1, y) ? 4 : 0) |
        (at(x + 1, y + 1) ? 2 : 0) |
        (at(x, y + 1) ? 1 : 0);
      for (const [e1, e2] of CASES[c] ?? []) {
        const p = (e: Edge) =>
          e === "T"
            ? key(2 * x + 1, 2 * y)
            : e === "R"
              ? key(2 * x + 2, 2 * y + 1)
              : e === "B"
                ? key(2 * x + 1, 2 * y + 2)
                : key(2 * x, 2 * y + 1);
        link(p(e1), p(e2));
      }
    }
  }
  const toPoint = (k: number): Vec2 => {
    const X = (k % W2) - 2;
    const Y = Math.floor(k / W2) - 2;
    // Örnek (x, y) hücre merkezidir: x0 + (x + 0.5) * cell.
    return { x: x0 + (X / 2 + 0.5) * cell, y: y0 + (Y / 2 + 0.5) * cell };
  };
  const rings: Vec2[][] = [];
  const used = new Set<number>();
  for (const start of links.keys()) {
    if (used.has(start)) continue;
    const ring: Vec2[] = [];
    let prev = -1;
    let current = start;
    while (!used.has(current)) {
      used.add(current);
      ring.push(toPoint(current));
      const next = (links.get(current) ?? []).find((n) => n !== prev && !used.has(n));
      if (next === undefined) break;
      prev = current;
      current = next;
    }
    if (ring.length >= 3) rings.push(ring);
  }
  return rings;
}

/** Şeklin duvar çokgenleri: dolgu alanı (kendi kuralıyla) ve her konturun çizgisi. */
function wallPolygons(
  shape: FillBoundaryShape,
  cell: number,
): { polygons: Vec2[][]; rule: FillRule }[] {
  const out: { polygons: Vec2[][]; rule: FillRule }[] = [];
  const contours = shape.contours.map(resolveAutoHandles);
  if (shape.style.fill !== null) {
    const closed = contours.filter((c) => c.closed && c.points.length >= 3);
    if (closed.length > 0) {
      out.push({ polygons: closed.map((c) => densePolyline(c, cell)), rule: shape.style.fillRule });
    }
  }
  const width = Math.max(
    shape.style.stroke !== null ? shape.style.strokeWidth : 0,
    MIN_WALL_CELLS * cell,
  );
  for (const contour of contours) {
    const outline = strokeOutline(contour, width);
    if (outline.length > 0) out.push({ polygons: outline, rule: "nonzero" });
  }
  return out;
}

/**
 * `point`'i çevreleyen kapalı alanı bulur; şekiller çizim sırasıyla (alttan üste) verilir.
 * Alan kapalı değilse (dışarı taşıyorsa) ya da nokta bir çizginin üstündeyse `null`.
 */
export function findFillArea(
  shapes: readonly FillBoundaryShape[],
  point: Vec2,
  options: FillAreaOptions,
): FillArea | null {
  if (!(options.cellSize > 0)) return null;
  const maxCells = options.maxCells ?? DEFAULT_MAX_CELLS;
  const walls = shapes.map((s) => wallPolygons(s, options.cellSize));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const groups of walls) {
    for (const g of groups) {
      for (const poly of g.polygons) {
        for (const p of poly) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
  }
  // Duvarların kutusu dışındaki nokta kesinlikle kapalı bir alanda değildir.
  if (!(point.x > minX && point.x < maxX && point.y > minY && point.y < maxY)) return null;

  const gap = Math.max(0, options.gap);
  let cell = options.cellSize;
  const area = (c: number) =>
    Math.ceil((maxX - minX + 2 * (gap + 4 * c)) / c) *
    Math.ceil((maxY - minY + 2 * (gap + 4 * c)) / c);
  while (area(cell) > maxCells) cell *= 1.25;
  const margin = gap + 4 * cell;
  const grid: Grid = {
    x0: minX - margin,
    y0: minY - margin,
    cell,
    w: Math.ceil((maxX - minX + 2 * margin) / cell),
    h: Math.ceil((maxY - minY + 2 * margin) / cell),
  };
  const { w, h } = grid;

  // Her hücrede onu kaplayan en alttaki şeklin sırası (yoksa -1).
  const label = new Int32Array(w * h).fill(-1);
  walls.forEach((groups, index) => {
    for (const g of groups) {
      rasterize(grid, g.polygons, g.rule, (i) => {
        if (label[i] === -1) label[i] = index;
      });
    }
  });
  const wall = new Uint8Array(w * h);
  for (let i = 0; i < wall.length; i++) wall[i] = label[i] !== -1 ? 1 : 0;

  const sx = Math.floor((point.x - grid.x0) / cell);
  const sy = Math.floor((point.y - grid.y0) / cell);
  const seed = sy * w + sx;
  if (wall[seed]) return null;

  const toWall = gap > 0 ? distanceSquared(wall, w, h) : null;
  // Boşluk payı tohumu da kapatıyorsa (dar bir alana tıklandı) payı küçülterek yeniden dene.
  // Pay yarıçaptır: iki yandan kalınlaşan duvarlar `gap` genişliğindeki açıklığı kapatır.
  const half = gap / 2 / cell;
  const radii = gap > 0 ? [half, half / 2, 0] : [0];
  let core: Uint8Array | null = null;
  let radius = 0;
  for (const r of radii) {
    const r2 = r * r;
    const open = (i: number) => !wall[i] && (r === 0 || (toWall?.[i] as number) > r2);
    if (!open(seed)) continue;
    core = flood(open, seed, w, h);
    radius = r;
    break;
  }
  if (!core) return null;

  // Geri genişletme: duvar olmayan, çekirdeğe pay + 1 hücre yakın ve ona bağlı hücreler.
  let filled = core;
  if (radius > 0) {
    const toCore = distanceSquared(core, w, h);
    const reach = (radius + 1) * (radius + 1);
    const grown = flood((i) => !wall[i] && (toCore[i] as number) <= reach, seed, w, h);
    if (grown) filled = grown;
  }
  // Çizgilerin altına bir hücre gir; değilen en alttaki şekli bul.
  const final = new Uint8Array(filled);
  let lowest = -1;
  for (let i = 0; i < filled.length; i++) {
    if (!filled[i]) continue;
    for (const n of [i - 1, i + 1, i - w, i + w]) {
      if (wall[n] && !final[n]) {
        final[n] = 1;
        const l = label[n] as number;
        if (lowest === -1 || l < lowest) lowest = l;
      }
    }
  }

  const contours = regionContours(ringsRegion(traceRings(final, grid)), TOLERANCE_CELLS * cell);
  if (contours.length === 0) return null;
  return { contours, belowShapeId: lowest >= 0 ? (shapes[lowest]?.id ?? null) : null };
}
