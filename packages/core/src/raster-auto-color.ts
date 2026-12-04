import type { KareDocument } from "./document";
import { distanceSquared } from "./fill-region";
import type { Id } from "./ids";
import { findLayer } from "./layers";
import { neighborDrawingFrame } from "./onion";
import { activeRasterDrawing } from "./scene";
import { paintBehind, type RasterPixels, type Rgba } from "./raster-fill";
import { matchByShape, MomentSum, STRONG_COVERAGE, type RegionShape } from "./region-shape";

// Raster çizimlerde otomatik renklendirme (v2.25). Vektör sürümünün (auto-color.ts) piksel
// karşılığı: önceki çizimin boya kovasıyla boyanmış alanlarının renkleri, yeni çizimin boş
// kapalı alanlarına taşınır.
// 1. Kağıt: hedef çizimin en yaygın rengi (çoğunlukla saydam; taranmış çizimde beyaz).
// 2. Mürekkep: kağıda bitişik ince piksellerin baskın renkleri (çizgiler). Boyanmış alanlar
//    kağıda bitişik olmadığından mürekkep sayılmaz.
// 3. Alanlar: kağıt pikselleri, boşluk payıyla (boya kovası gibi) bölgelere ayrılır.
// 4. Oylar: her alanın pikselleri önceki çizimde (çizim kaydıysa hizalanarak) okunur; kağıt
//    ve mürekkep olmayan opak renkler oy verir. Alanın en az çeyreğini kaplayan renk kazanır.
// 5. Boyama: alan o renge boyanır, dolgu çizgilerin iki piksel altına girer (dikiş kalmaz).
// Boyanmış alanlar kağıt olmadığından olduğu gibi kalır. Saf ve DOM'suz.

export interface RasterAutoColorOptions {
  /** Kapatılacak en büyük boşluk, piksel (boya kovasındaki gibi); 0 = boşluk kapatma yok. */
  readonly gap: number;
}

export interface RasterAutoColorResult {
  readonly pixels: Uint8ClampedArray;
  /** Boyanan alan sayısı. */
  readonly filled: number;
}

/** Kağıda benzer sayılan en büyük kanal farkı (önceden çarpılmış, 0–255). */
const PAPER_TOLERANCE = 48;
/** Oy veren pikselin en az saydamlığı (yumuşak kenarlar oy vermez). */
const VOTE_ALPHA = 200;
/** Bir rengin mürekkep sayılması için kağıda bitişik piksellerdeki en az payı. */
const INK_SHARE = 0.05;
/** Kazanan rengin alanı en az bu oranda kaplaması gerekir. */
const MIN_COVERAGE = 0.25;
/** Bundan küçük alanlar (birkaç piksellik boşluklar) boyanmaz. */
const MIN_REGION = 6;
const UNDERLAP = 2;
/** Biçimle eşlenecek alanın en küçük boyu, resmin köşegenine oranla (küçük boşluklar değil). */
const MIN_SHAPE_SIZE = 0.03;
/** Saydam piksellerin renk kutusu. */
const CLEAR = 4096;

/** 4 bitlik kanallarla renk kutusu; saydam (alfa < 48) pikseller tek kutu. */
function binOf(data: ArrayLike<number>, k: number): number {
  if ((data[k + 3] as number) < PAPER_TOLERANCE) return CLEAR;
  return (
    (((data[k] as number) >> 4) << 8) |
    (((data[k + 1] as number) >> 4) << 4) |
    ((data[k + 2] as number) >> 4)
  );
}

/** Kağıt: en yaygın renk kutusu ve o kutudaki ilk pikselin rengi. */
function paperOf(data: ArrayLike<number>, count: number) {
  const bins = new Uint32Array(CLEAR + 1);
  for (let i = 0, k = 0; i < count; i++, k += 4) {
    const b = binOf(data, k);
    bins[b] = (bins[b] as number) + 1;
  }
  let best = CLEAR;
  for (let b = 0; b <= CLEAR; b++) if ((bins[b] as number) > (bins[best] as number)) best = b;
  let color: readonly number[] = [0, 0, 0, 0];
  if (best !== CLEAR) {
    for (let i = 0, k = 0; i < count; i++, k += 4) {
      if (binOf(data, k) === best) {
        color = [data[k] as number, data[k + 1] as number, data[k + 2] as number, 255];
        break;
      }
    }
  }
  return { clear: best === CLEAR, color };
}

/** Piksel kağıda benziyor mu (önceden çarpılmış kanallarda)? */
function paperTest(paper: { clear: boolean; color: readonly number[] }) {
  const [pr, pg, pb] = paper.color as [number, number, number];
  return (data: ArrayLike<number>, k: number): boolean => {
    const alpha = data[k + 3] as number;
    if (paper.clear) return alpha < PAPER_TOLERANCE;
    const a = alpha / 255;
    return (
      Math.abs(alpha - 255) <= PAPER_TOLERANCE &&
      Math.abs((data[k] as number) * a - pr) <= PAPER_TOLERANCE &&
      Math.abs((data[k + 1] as number) * a - pg) <= PAPER_TOLERANCE &&
      Math.abs((data[k + 2] as number) * a - pb) <= PAPER_TOLERANCE
    );
  };
}

/** Kağıda iki piksel içinde bitişik, belirgin (alfa ≥ 128) duvar piksellerinin baskın renkleri. */
function inkOf(data: ArrayLike<number>, wall: Uint8Array, w: number, h: number): Set<number> {
  const bins = new Map<number, number>();
  let total = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!wall[i] || (data[i * 4 + 3] as number) < 128) continue;
      let near = false;
      for (let d = 1; d <= 2 && !near; d++) {
        near =
          (x >= d && !wall[i - d]) ||
          (x + d < w && !wall[i + d]) ||
          (y >= d && !wall[i - d * w]) ||
          (y + d < h && !wall[i + d * w]);
      }
      if (!near) continue;
      const bin = binOf(data, i * 4);
      bins.set(bin, (bins.get(bin) ?? 0) + 1);
      total++;
    }
  }
  const ink = new Set<number>();
  for (const [bin, n] of bins) if (n >= total * INK_SHARE) ink.add(bin);
  return ink;
}

/**
 * Alanlar: kağıt pikselleri, boşluk payı kadar kalınlaştırılmış duvarlarla bölünür (4 komşulu),
 * sonra pay kadar geri genişletilir. Duvar ya da hiçbir alana ulaşmayan piksel −1.
 */
function regionsOf(wall: Uint8Array, w: number, h: number, gap: number) {
  const label = new Int32Array(w * h).fill(-1);
  const r = Math.max(0, gap) / 2;
  const toWall = r > 0 ? distanceSquared(wall, w, h) : null;
  const open = (i: number) => !wall[i] && (toWall === null || (toWall[i] as number) > r * r);
  let count = 0;
  const stack: number[] = [];
  for (let seed = 0; seed < label.length; seed++) {
    if (label[seed] !== -1 || !open(seed)) continue;
    label[seed] = count;
    stack.push(seed);
    while (stack.length > 0) {
      const i = stack.pop() as number;
      const x = i % w;
      const visit = (n: number) => {
        if (label[n] === -1 && open(n)) {
          label[n] = count;
          stack.push(n);
        }
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
    count++;
  }
  // Geri genişletme: duvar olmayan etiketsiz pikseller en yakın alana (en çok pay + 1 adım).
  if (r > 0) {
    let front: number[] = [];
    for (let i = 0; i < label.length; i++) if (label[i] !== -1) front.push(i);
    for (let step = 0; step < Math.ceil(r) + 1 && front.length > 0; step++) {
      const next: number[] = [];
      for (const i of front) {
        const x = i % w;
        const l = label[i] as number;
        const visit = (n: number) => {
          if (label[n] === -1 && !wall[n]) {
            label[n] = l;
            next.push(n);
          }
        };
        if (x > 0) visit(i - 1);
        if (x < w - 1) visit(i + 1);
        if (i >= w) visit(i - w);
        if (i < w * (h - 1)) visit(i + w);
      }
      front = next;
    }
  }
  return { label, count };
}

/**
 * Önceki çizimin boyalı alanları: mürekkeple bölünen alanlardan yarısından çoğu tek bir boya
 * rengiyle (mürekkep ve kağıt dışı opak renk) kaplı olanlar; biçimleri ve renkleri.
 */
function paintedRegions(
  image: RasterPixels,
  isInk: (i: number) => boolean,
  isPaper: (data: ArrayLike<number>, k: number) => boolean,
  ink: ReadonlySet<number>,
  w: number,
  h: number,
  gap: number,
): { shape: RegionShape; key: number; color: readonly number[] }[] {
  const wall = new Uint8Array(w * h);
  for (let i = 0; i < wall.length; i++) wall[i] = isInk(i) ? 1 : 0;
  const { label, count } = regionsOf(wall, w, h, gap);
  const forms = Array.from({ length: count }, () => new MomentSum());
  const bins = Array.from({ length: count }, () => new Map<number, number>());
  const firstColor = new Map<number, readonly number[]>();
  const { data } = image;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const l = label[i] as number;
      if (l < 0) continue;
      forms[l]?.add(x, y);
      const k = i * 4;
      if ((data[k + 3] as number) < VOTE_ALPHA || isPaper(data, k)) continue;
      const bin = binOf(data, k);
      if (ink.has(bin)) continue;
      if (!firstColor.has(bin)) {
        firstColor.set(bin, [data[k] as number, data[k + 1] as number, data[k + 2] as number, 255]);
      }
      const byBin = bins[l];
      byBin?.set(bin, (byBin.get(bin) ?? 0) + 1);
    }
  }
  const out: { shape: RegionShape; key: number; color: readonly number[] }[] = [];
  for (let l = 0; l < count; l++) {
    const shape = forms[l]?.shape(1);
    if (!shape || shape.area < MIN_REGION) continue;
    let best = -1;
    let most = 0;
    for (const [bin, n] of bins[l] ?? []) {
      if (n > most) {
        best = bin;
        most = n;
      }
    }
    const color = firstColor.get(best);
    if (color && most > shape.area / 2) out.push({ shape, key: best, color });
  }
  return out;
}

/**
 * Çizimin kayması (vektördeki `drawingOffset` gibi): iki çizimin mürekkep pikselleri kaba bir
 * ızgarada en çok örtüşecek biçimde aranır (önce kaba, sonra ince). Kayma örtüşmeyi belirgin
 * artırmıyorsa sıfır. Dönüş: hedef piksel = kaynak piksel + kayma.
 */
function inkOffset(
  sourceInk: (i: number) => boolean,
  targetInk: (i: number) => boolean,
  w: number,
  h: number,
): { x: number; y: number } {
  const size = Math.max(w, h);
  const key = (x: number, y: number) => x * 73856093 + y;
  const search = (cell: number, radius: number, start: { x: number; y: number }) => {
    const hits = new Set<number>();
    const cells = new Map<number, { x: number; y: number }>();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (targetInk(i)) {
          const cx = Math.floor(x / cell);
          const cy = Math.floor(y / cell);
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) hits.add(key(cx + dx, cy + dy));
        }
        if (sourceInk(i)) {
          const cx = Math.floor((x + start.x) / cell);
          const cy = Math.floor((y + start.y) / cell);
          cells.set(key(cx, cy), { x: cx, y: cy });
        }
      }
    }
    const list = [...cells.values()];
    const scoreAt = (dx: number, dy: number) => {
      let n = 0;
      for (const c of list) if (hits.has(key(c.x + dx, c.y + dy))) n++;
      return n;
    };
    let best = { dx: 0, dy: 0, score: scoreAt(0, 0) };
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const score = scoreAt(dx, dy);
        if (
          score > best.score ||
          (score === best.score && dx * dx + dy * dy < best.dx ** 2 + best.dy ** 2)
        ) {
          best = { dx, dy, score };
        }
      }
    }
    return {
      offset: { x: start.x + best.dx * cell, y: start.y + best.dy * cell },
      score: best.score,
    };
  };
  const coarse = Math.max(1, size / 48);
  const first = search(coarse, 24, { x: 0, y: 0 });
  const fine = Math.max(1, size / 192);
  const refined = search(fine, 6, first.offset);
  const still = search(fine, 0, { x: 0, y: 0 }).score;
  const offset = refined.score > still * 1.15 ? refined.offset : { x: 0, y: 0 };
  return { x: Math.round(offset.x), y: Math.round(offset.y) };
}

/**
 * `source` çiziminin boyalı alanlarının renklerini `target` çiziminin boş kapalı alanlarına
 * taşır (iki resim aynı boyutta). Boyanacak alan yoksa `null`.
 */
export function autoColorRasterPixels(
  source: RasterPixels,
  target: RasterPixels,
  options: RasterAutoColorOptions,
): RasterAutoColorResult | null {
  const { width: w, height: h } = target;
  if (source.width !== w || source.height !== h || w === 0 || h === 0) return null;
  const count = w * h;
  const paper = paperOf(target.data, count);
  const isPaper = paperTest(paper);
  const wall = new Uint8Array(count);
  for (let i = 0; i < count; i++) wall[i] = isPaper(target.data, i * 4) ? 0 : 1;
  const ink = inkOf(target.data, wall, w, h);
  if (ink.size === 0) return null;

  const isInk = (data: ArrayLike<number>) => (i: number) =>
    (data[i * 4 + 3] as number) >= 128 && ink.has(binOf(data, i * 4));
  const shift = inkOffset(isInk(source.data), isInk(target.data), w, h);

  const { label, count: regions } = regionsOf(wall, w, h, options.gap);
  if (regions === 0) return null;
  const sizes = new Uint32Array(regions);
  const forms = Array.from({ length: regions }, () => new MomentSum());
  /** Resmin kenarına değen alanlar (arka plan): biçimle eşlenmez. */
  const edge = new Uint8Array(regions);
  // Oylar: alan → (renk kutusu → oy); her kutunun rengi ilk oy verenin rengidir.
  const votes = new Map<number, Map<number, number>>();
  const colors = new Map<number, readonly number[]>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const l = label[i] as number;
      if (l < 0) continue;
      sizes[l] = (sizes[l] as number) + 1;
      forms[l]?.add(x, y);
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge[l] = 1;
      const sx = x - shift.x;
      const sy = y - shift.y;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const k = (sy * w + sx) * 4;
      const data = source.data;
      if ((data[k + 3] as number) < VOTE_ALPHA || isPaper(data, k)) continue;
      const bin = binOf(data, k);
      if (ink.has(bin)) continue;
      if (!colors.has(bin)) {
        colors.set(bin, [data[k] as number, data[k + 1] as number, data[k + 2] as number, 255]);
      }
      let byBin = votes.get(l);
      if (!byBin) votes.set(l, (byBin = new Map()));
      byBin.set(bin, (byBin.get(bin) ?? 0) + 1);
    }
  }

  // Dönen ya da büyüyen parçalar için (v2.25): önceki çizimin boyalı alanları ve biçimleri.
  // Yalnızca bir alan biçim eşlemesine düşerse hesaplanır (çoğu çizimde gerekmez).
  let sources: ReturnType<typeof paintedRegions> | null = null;
  const sourceRegions = () => {
    if (!sources) {
      sources = paintedRegions(source, isInk(source.data), isPaper, ink, w, h, options.gap);
      for (const s of sources) if (!colors.has(s.key)) colors.set(s.key, s.color);
    }
    return sources;
  };
  const diagonal = Math.hypot(w, h);
  const minShapeArea = (diagonal * MIN_SHAPE_SIZE) ** 2;

  const fill = new Array<readonly number[] | null>(regions).fill(null);
  let filled = 0;
  for (let l = 0; l < regions; l++) {
    const size = sizes[l] as number;
    if (size < MIN_REGION) continue;
    let best = -1;
    let most = 0;
    for (const [bin, n] of votes.get(l) ?? []) {
      if (n > most) {
        best = bin;
        most = n;
      }
    }
    const coverage = most / size;
    let chosen = coverage >= STRONG_COVERAGE ? best : -1;
    if (chosen < 0 && size >= minShapeArea && !edge[l]) {
      // Örtüşme zayıf: önceki çizimde biçimce en benzer boyalı alan.
      const form = forms[l]?.shape(1);
      chosen = (form && matchByShape(form, sourceRegions(), diagonal, shift)) ?? -1;
    }
    if (chosen < 0 && coverage >= MIN_COVERAGE) chosen = best;
    if (chosen < 0) continue;
    fill[l] = colors.get(chosen) ?? null;
    if (fill[l]) filled++;
  }
  if (filled === 0) return null;

  // Boyama: alan pikselleri, sonra çizgilerin altına iki piksel (ilk varan alanın rengi).
  const out = Uint8ClampedArray.from(target.data);
  const under = new Int32Array(count).fill(-1);
  let front: number[] = [];
  for (let i = 0; i < count; i++) {
    const l = label[i] as number;
    const color = l >= 0 ? fill[l] : null;
    if (!color) continue;
    const k = i * 4;
    if (paper.clear) {
      paintBehind(out, k, color as Rgba);
    } else {
      out[k] = color[0] as number;
      out[k + 1] = color[1] as number;
      out[k + 2] = color[2] as number;
      out[k + 3] = 255;
    }
    front.push(i);
  }
  for (let step = 0; step < UNDERLAP; step++) {
    const next: number[] = [];
    for (const i of front) {
      const from = (label[i] as number) >= 0 ? (label[i] as number) : (under[i] as number);
      const x = i % w;
      const visit = (n: number) => {
        if (wall[n] && under[n] === -1) {
          under[n] = from;
          next.push(n);
        }
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
    front = next;
  }
  for (let i = 0; i < count; i++) {
    const l = under[i] as number;
    const color = l >= 0 ? fill[l] : null;
    if (color) paintBehind(out, i * 4, color as Rgba);
  }
  return { pixels: out, filled };
}

/** Boyanacak çizim çifti (raster katmanının çizim kimlikleri). */
export interface RasterAutoColorStep {
  readonly sourceId: Id;
  readonly targetId: Id;
}

/**
 * Raster katmanında otomatik renklendirme planı: `following` değilse `frame`'de görünen çizim
 * bir öncekinden; ise o çizimden başlayarak sonraki bütün çizimler sırayla (her biri bir
 * öncekinin boyanmış halinden). Plan yoksa boş dizi. Pikseller uygulamada işlenir.
 */
export function rasterAutoColorPlan(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  following: boolean,
): RasterAutoColorStep[] {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "raster") return [];
  const at = (f: number) => activeRasterDrawing(layer, doc.animation, f);
  if (!following) {
    const target = at(frame);
    const previous = neighborDrawingFrame(doc, layerId, frame, -1);
    const source = previous === null ? null : at(previous);
    return target && source && source !== target ? [{ sourceId: source, targetId: target }] : [];
  }
  const steps: RasterAutoColorStep[] = [];
  const seen = new Set<Id>();
  let current = frame;
  for (;;) {
    const source = at(current);
    if (!source || seen.has(source)) break;
    seen.add(source);
    const next = neighborDrawingFrame(doc, layerId, current, 1);
    if (next === null) break;
    const target = at(next);
    if (target && !seen.has(target)) steps.push({ sourceId: source, targetId: target });
    current = next;
  }
  return steps;
}
