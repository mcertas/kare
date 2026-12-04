import { distanceSquared } from "./fill-region";

// Raster boya kovası (v2.24). Vektör boya kovasının (fill-region.ts) piksel karşılığı:
// 1. Tıklanan pikselin rengine benzemeyen pikseller "duvar"dır (çizgiler).
// 2. Duvarlar boşluk payı kadar kalınlaştırılır; böylece çizgilerdeki küçük açıklıklar kapanır.
// 3. Tıklanan pikselden (4 komşulu) doldurulur; resmin kenarına ulaşmak serbesttir (arka planı
//    boyamak da bir dolgudur).
// 4. Dolgu, duvarları aşmadan aynı pay kadar geri genişletilir.
// 5. Dolgu çizgilerin altına birkaç piksel girer ("altına boya"): yumuşak (yarı saydam) çizgi
//    kenarları dolgunun üstünde kalır, arada beyaz dikiş görünmez.
// Saf ve DOM'suz: pikseller RGBA dizisi olarak gelir, yeni dizi döner.

/** RGBA pikseller, satır satır (ImageData ile aynı düzen). */
export interface RasterPixels {
  readonly data: ArrayLike<number>;
  readonly width: number;
  readonly height: number;
}

/** 0–255 aralığında RGBA renk. */
export type Rgba = readonly [number, number, number, number];

export interface RasterFillOptions {
  /** Kapatılacak en büyük boşluğun genişliği, piksel; 0 = boşluk kapatma yok. */
  readonly gap: number;
  /** Tıklanan renge "benzer" sayılan en büyük kanal farkı (0–255). */
  readonly tolerance?: number;
  /** Dolgunun çizgilerin altına girdiği genişlik, piksel. */
  readonly underlap?: number;
}

export const DEFAULT_RASTER_FILL_TOLERANCE = 48;
const DEFAULT_UNDERLAP = 2;

/** Pikselin önceden çarpılmış (premultiplied) rengi: saydam pikseller rengine bakılmadan eşit. */
function premultiplied(data: ArrayLike<number>, i: number): Rgba {
  const a = (data[i + 3] as number) / 255;
  return [
    (data[i] as number) * a,
    (data[i + 1] as number) * a,
    (data[i + 2] as number) * a,
    data[i + 3] as number,
  ];
}

/** Tohumdan 4 komşulu doldurma; resmin kenarı duvar sayılmaz, yalnızca sınırdır. */
function floodOpen(open: (i: number) => boolean, seed: number, w: number, h: number): Uint8Array {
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
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  return out;
}

/**
 * Dolgunun çizgilerin altına girdiği pikseller: dolgunun kenarından duvarlara doğru `steps`
 * adım (4 komşulu). Tam uzaklık dönüşümü gerekmez; yalnızca kenar dolaşılır.
 */
function underlapMask(
  filled: Uint8Array,
  wall: Uint8Array,
  w: number,
  h: number,
  steps: number,
): Uint8Array {
  const out = new Uint8Array(w * h);
  if (steps < 1) return out;
  let next: number[] = [];
  const visit = (n: number) => {
    if (wall[n] && !out[n] && !filled[n]) {
      out[n] = 1;
      next.push(n);
    }
  };
  const spread = (i: number) => {
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  };
  for (let i = 0; i < filled.length; i++) if (filled[i]) spread(i);
  for (let s = 1; s < steps; s++) {
    const front = next;
    next = [];
    for (const i of front) spread(i);
  }
  return out;
}

/** Hedefin altına boyar (destination-over); düz (premultiplied olmayan) RGBA. */
export function paintBehind(out: Uint8ClampedArray, i: number, color: Rgba): void {
  const da = (out[i + 3] as number) / 255;
  const sa = (color[3] / 255) * (1 - da);
  const a = da + sa;
  if (a <= 0) return;
  for (let c = 0; c < 3; c++) {
    out[i + c] = Math.round(((out[i + c] as number) * da + (color[c] as number) * sa) / a);
  }
  out[i + 3] = Math.round(a * 255);
}

/**
 * (`x`, `y`) pikselinin bulunduğu alanı `color` ile doldurur; yeni pikselleri döndürür. Nokta
 * resmin dışındaysa ya da hiçbir piksel değişmiyorsa `null`.
 */
export function fillRasterPixels(
  image: RasterPixels,
  x: number,
  y: number,
  color: Rgba,
  options: RasterFillOptions,
): Uint8ClampedArray | null {
  const { width: w, height: h, data } = image;
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (!(sx >= 0 && sy >= 0 && sx < w && sy < h)) return null;
  const tolerance = options.tolerance ?? DEFAULT_RASTER_FILL_TOLERANCE;
  const seed = sy * w + sx;
  const target = premultiplied(data, seed * 4);
  // Tıklanan yer zaten bu renkteyse yapılacak bir şey yok (yeniden tıklamak çizgiyi aşındırmasın).
  const wanted = premultiplied(color, 0);
  if (wanted.every((v, c) => Math.abs(v - (target[c] as number)) < 1)) return null;

  // 1. Duvarlar: tıklanan renkten farklı pikseller (önceden çarpılmış kanallarda en büyük fark).
  const wall = new Uint8Array(w * h);
  const [tr, tg, tb, ta] = target;
  for (let i = 0, k = 0; i < wall.length; i++, k += 4) {
    const a = (data[k + 3] as number) / 255;
    const far =
      Math.abs((data[k + 3] as number) - ta) > tolerance ||
      Math.abs((data[k] as number) * a - tr) > tolerance ||
      Math.abs((data[k + 1] as number) * a - tg) > tolerance ||
      Math.abs((data[k + 2] as number) * a - tb) > tolerance;
    wall[i] = far ? 1 : 0;
  }

  // 2–3. Boşluk payıyla doldurma. Pay tohumu da kapatıyorsa (dar alan) küçülterek yeniden dene.
  const gap = Math.max(0, options.gap);
  const toWall = gap > 0 ? distanceSquared(wall, w, h) : null;
  const half = gap / 2;
  const radii = gap > 0 ? [half, half / 2, 0] : [0];
  let core: Uint8Array | null = null;
  let radius = 0;
  for (const r of radii) {
    const r2 = r * r;
    const open = (i: number) => !wall[i] && (r === 0 || (toWall?.[i] as number) > r2);
    if (!open(seed)) continue;
    core = floodOpen(open, seed, w, h);
    radius = r;
    break;
  }
  if (!core) return null;

  // 4. Geri genişletme: duvar olmayan, çekirdeğe pay + 1 piksel yakın ve ona bağlı pikseller.
  let filled = core;
  if (radius > 0) {
    const toCore = distanceSquared(core, w, h);
    const reach = (radius + 1) * (radius + 1);
    filled = floodOpen((i) => !wall[i] && (toCore[i] as number) <= reach, seed, w, h);
  }

  // 5. Boyama: alan yeni renge döner; çizgi kenarları dolgunun altına boyanır. Tıklanan yer
  // saydamsa alanın soluk pikselleri de (silinmemiş ince izler) korunur.
  const under = underlapMask(filled, wall, w, h, Math.max(0, options.underlap ?? DEFAULT_UNDERLAP));
  const transparent = target[3] <= tolerance;
  const out = data instanceof Uint8ClampedArray ? data.slice() : Uint8ClampedArray.from(data);
  let changed = false;
  for (let i = 0; i < filled.length; i++) {
    const k = i * 4;
    if (filled[i] && !transparent) {
      out[k] = color[0];
      out[k + 1] = color[1];
      out[k + 2] = color[2];
      out[k + 3] = color[3];
    } else if (filled[i] || under[i]) {
      paintBehind(out, k, color);
    } else {
      continue;
    }
    if (
      out[k] !== data[k] ||
      out[k + 1] !== data[k + 1] ||
      out[k + 2] !== data[k + 2] ||
      out[k + 3] !== data[k + 3]
    ) {
      changed = true;
    }
  }
  return changed ? out : null;
}
