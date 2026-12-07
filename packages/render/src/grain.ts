import { seededRandom, type BrushGrain, type BrushStamp } from "@kare/core";
import { drawStamps, type BrushImage } from "./brushes";
import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";

// Fırça dokusu (grain, v2.26). Yerleşik dokular burada tohumlu ve döşenebilir (kenarları
// birbirine uyan) üretilir. Doku bir maskeye çevrilir: açık yerler boyayı `depth` oranında
// alır. Kâğıt kipinde çizginin damgaları önce ayrı bir tuvale basılır, maske katman
// koordinatında üstünden silinir ve sonuç tek parça olarak çizilir; damga kipinde maske fırça
// görüntüsüne bir kez uygulanır (her damga aynı dokuyu taşır).

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Yerleşik dokuların kenarı, piksel (döşenir). */
export const GRAIN_SIZE = 256;

/**
 * Döşenebilir değer gürültüsü: `cells` × `cells` ızgaranın köşelerinde rastgele değerler,
 * aralarında yumuşak geçiş; ızgara kenarlarda başa sarar. Değerler 0–1.
 */
function periodicNoise(size: number, cells: number, random: () => number): Float32Array {
  const lattice = Array.from({ length: cells * cells }, () => random());
  const at = (x: number, y: number) =>
    lattice[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const out = new Float32Array(size * size);
  const step = size / cells;
  for (let y = 0; y < size; y++) {
    const gy = y / step;
    const y0 = Math.floor(gy);
    const ty = smooth(gy - y0);
    for (let x = 0; x < size; x++) {
      const gx = x / step;
      const x0 = Math.floor(gx);
      const tx = smooth(gx - x0);
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
      const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      out[y * size + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/** Birkaç ölçekte gürültünün ağırlıklı toplamı, sonra 0–1'e gerilir. */
function fractal(size: number, octaves: readonly [number, number][], seed: number): Float32Array {
  const random = seededRandom(seed);
  const out = new Float32Array(size * size);
  for (const [cells, weight] of octaves) {
    const layer = periodicNoise(size, cells, random);
    for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) + (layer[i] ?? 0) * weight;
  }
  return stretch(out);
}

function stretch(values: Float32Array): Float32Array {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const range = max - min || 1;
  return values.map((v) => (v - min) / range);
}

/** Yerleşik dokuların açıklık değerleri (0 koyu: boya kalır, 1 açık: boya kalkar). */
const GRAINS: Readonly<Record<string, (size: number) => Float32Array>> = {
  // İnce, yumuşak kâğıt dokusu.
  "builtin:paper": (size) =>
    fractal(
      size,
      [
        [16, 0.15],
        [32, 0.25],
        [64, 0.3],
        [128, 0.3],
      ],
      41,
    ),
  // Örgü tuval: yatay ve dikey iplikler dama düzeninde, üstünde hafif gürültü.
  "builtin:canvas": (size) => {
    const threads = 32;
    const noise = fractal(size, [[64, 1]], 7);
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cx = Math.floor((x / size) * threads);
        const cy = Math.floor((y / size) * threads);
        const horizontal = (cx + cy) % 2 === 0;
        const t = horizontal ? (y / size) * threads : (x / size) * threads;
        // İpliğin ortası yüksek (boya kalır), kenarları arası çukur (boya kalkar).
        const thread = Math.sin((t - Math.floor(t)) * Math.PI);
        out[y * size + x] = 1 - (0.75 * thread + 0.25 * (noise[y * size + x] ?? 0));
      }
    }
    return stretch(out);
  },
  // Kurşun kalem greni: piksel piksel rastgele.
  "builtin:noise": (size) => {
    const random = seededRandom(13);
    return Float32Array.from({ length: size * size }, () => random());
  },
  // Pürüzlü, iri lekeler (kuru fırça, sünger).
  "builtin:rough": (size) => {
    const base = fractal(
      size,
      [
        [4, 0.4],
        [8, 0.25],
        [16, 0.15],
        [32, 0.12],
        [64, 0.08],
      ],
      23,
    );
    // Karşıtlığı artır: lekeler belirgin olsun.
    return base.map((v) => Math.min(1, Math.max(0, (v - 0.35) * 2.2)));
  },
};

/**
 * Dokunun bir pikselinin açıklığı (0–1; açık yerler boyayı alır): ters çevirme, sonra karşıtlık
 * (0,5 çevresinde) ve parlaklık (v2.26). Saf; test edilir.
 */
export function grainLight(value: number, grain: BrushGrain): number {
  const v = grain.invert ? 1 - value : value;
  const contrasted = (v - 0.5) * (1 + (grain.contrast ?? 0)) + 0.5 + (grain.brightness ?? 0);
  return Math.min(1, Math.max(0, contrasted));
}

/** Maskenin önbellek anahtarı (görünümünü değiştiren alanlar). */
const grainKey = (grain: BrushGrain) =>
  `${grain.textureId}|${grain.depth}|${grain.invert}|${grain.brightness ?? 0}|${grain.contrast ?? 0}`;

/** Açıklık değerlerinden maske: siyah, saydamlığı kaldırılacak boya miktarı. */
function maskFromValues(values: Float32Array, size: number, grain: BrushGrain) {
  const canvas = createScratchCanvas(size, size);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) return null;
  const image = ctx.createImageData(size, size);
  const px = image.data;
  for (let i = 0; i < values.length; i++) {
    const light = grainLight(values[i] ?? 0, grain);
    px[i * 4 + 3] = Math.round(255 * grain.depth * light);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Bir görüntünün (dokümanın dokusu) açıklık değerleri; saydam yerler açık sayılır. */
function valuesFromImage(source: BrushImage): { values: Float32Array; size: number } | null {
  const w = source.width;
  const h = source.height;
  if (w === 0 || h === 0) return null;
  const canvas = createScratchCanvas(w, h);
  const ctx = canvas && scratchContext(canvas, { willReadFrequently: true });
  if (!canvas || !ctx) return null;
  ctx.drawImage(source, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data;
  // Maske kare olmayabilir; değerler aynı boyda tutulur.
  const values = new Float32Array(w * h);
  for (let i = 0; i < values.length; i++) {
    const a = (px[i * 4 + 3] ?? 0) / 255;
    const lum =
      (0.299 * (px[i * 4] ?? 0) + 0.587 * (px[i * 4 + 1] ?? 0) + 0.114 * (px[i * 4 + 2] ?? 0)) /
      255;
    values[i] = lum * a + (1 - a);
  }
  return { values, size: w === h ? w : -1 };
}

/** Kare olmayan doku için maske (değerler satır satır). */
function maskFromImage(source: BrushImage, grain: BrushGrain) {
  const read = valuesFromImage(source);
  if (!read) return null;
  if (read.size > 0) return maskFromValues(read.values, read.size, grain);
  const canvas = createScratchCanvas(source.width, source.height);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) return null;
  const image = ctx.createImageData(source.width, source.height);
  read.values.forEach((v, i) => {
    image.data[i * 4 + 3] = Math.round(255 * grain.depth * grainLight(v, grain));
  });
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Doku görüntüleri ve maskeleri. Yerleşikler üretilir; dokümanın dokuları `external`'dan
 * (yüklenmemişse `null`: çizgi o an dokusuz çizilir). Maskeler doku, derinlik ve ters çevirmeye
 * göre önbelleklenir.
 */
export function createGrainImages(external: (id: string) => BrushImage | null = () => null) {
  const builtins = new Map<string, Float32Array>();
  const masks = new Map<string, { source: BrushImage | null; mask: ScratchCanvas | null }>();

  return {
    /** Dokunun maskesi; doku bilinmiyorsa ya da henüz yüklenmediyse `null`. */
    mask(grain: BrushGrain): ScratchCanvas | null {
      const key = grainKey(grain);
      const make = GRAINS[grain.textureId];
      if (make) {
        const hit = masks.get(key);
        if (hit) return hit.mask;
        let values = builtins.get(grain.textureId);
        if (!values) {
          values = make(GRAIN_SIZE);
          builtins.set(grain.textureId, values);
        }
        const mask = maskFromValues(values, GRAIN_SIZE, grain);
        masks.set(key, { source: null, mask });
        return mask;
      }
      const source = external(grain.textureId);
      if (!source) return null;
      const hit = masks.get(key);
      // Aynı kimlikle yeni görüntü gelirse maske yeniden üretilir.
      if (hit && hit.source === source) return hit.mask;
      const mask = maskFromImage(source, grain);
      masks.set(key, { source, mask });
      return mask;
    },
  };
}

export type GrainImages = ReturnType<typeof createGrainImages>;

/** Damga kipinde dokulu fırça görüntüleri: görüntü ve doku ayarına göre önbellek. */
const stampGrained = new WeakMap<object, Map<string, ScratchCanvas | null>>();

/** Damga kipinde dokulu fırça görüntüsü (önbellekli; ıslak boya da kullanır). */
export function grainedImage(image: BrushImage, mask: ScratchCanvas, grain: BrushGrain) {
  const key = `${grainKey(grain)}|${grain.scale}`;
  let byKey = stampGrained.get(image);
  if (!byKey) {
    byKey = new Map();
    stampGrained.set(image, byKey);
  }
  if (byKey.has(key)) return byKey.get(key) ?? null;
  const canvas = createScratchCanvas(image.width, image.height);
  const ctx = canvas && scratchContext(canvas);
  if (canvas && ctx) {
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    const pattern = ctx.createPattern(mask, "repeat");
    if (pattern) {
      // Bir döşeme fırça görüntüsünün uzun kenarı × scale kadar.
      const tile = (Math.max(image.width, image.height) * grain.scale) / mask.width;
      pattern.setTransform(new DOMMatrix([tile, 0, 0, tile, 0, 0]));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, image.width, image.height);
    }
  }
  byKey.set(key, canvas);
  return canvas;
}

/** Ara tuvaller (her çizgi için yeniden kullanılır, gerekirse büyür): çizgi ve ikinci uç. */
const scratches: (ScratchCanvas | null)[] = [null, null];

function scratchOf(index: 0 | 1, width: number, height: number) {
  let canvas = scratches[index] ?? null;
  if (!canvas || canvas.width < width || canvas.height < height) {
    canvas = createScratchCanvas(
      Math.max(width, canvas?.width ?? 0),
      Math.max(height, canvas?.height ?? 0),
    );
    scratches[index] = canvas;
  }
  const ctx = canvas && scratchContext(canvas);
  return canvas && ctx ? { canvas, ctx } : null;
}

/** İkili fırçanın ikinci ucu (v2.26): damgaları, görüntüsü ve maskeleme biçimi. */
export interface DualStamps {
  readonly stamps: readonly BrushStamp[];
  readonly image: BrushImage;
  readonly mode: "intersect" | "subtract";
}

export interface BrushStampOptions {
  readonly grain?: BrushGrain | undefined;
  readonly grains?: GrainImages | null;
  readonly dual?: DualStamps | null;
}

/** Damgaların katman koordinatındaki sınırı (döndürülmüş damga köşeleri dahil). */
function stampBounds(lists: readonly (readonly BrushStamp[])[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const list of lists) {
    for (const s of list) {
      const r = s.size * 0.71;
      minX = Math.min(minX, s.x - r);
      minY = Math.min(minY, s.y - r);
      maxX = Math.max(maxX, s.x + r);
      maxY = Math.max(maxY, s.y + r);
    }
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Damgaları dokuyla ve ikili fırçayla basar (vektör çizgi, raster boya ve önizleme ortak).
 * İkisi de yoksa (ya da dokunun maskesi henüz hazır değilse) düz `drawStamps`. Kâğıt dokusu ve
 * ikili fırça çizgiyi ayrı bir tuvalde maskeler, sonuç tek parça olarak çizilir.
 */
export function drawBrushStamps(
  ctx: Context2D,
  stamps: readonly BrushStamp[],
  image: BrushImage,
  alpha: number,
  { grain, grains = null, dual = null }: BrushStampOptions = {},
): void {
  const mask = grain && grains?.mask(grain);
  // Damga kipinde doku fırça görüntüsüne bir kez uygulanır.
  const tip =
    grain && mask && grain.mode === "stamp" ? (grainedImage(image, mask, grain) ?? image) : image;
  const paper = grain && mask && grain.mode === "paper" ? mask : null;
  const useDual = dual !== null && dual.stamps.length > 0;
  if (stamps.length === 0) return;
  if (!paper && !useDual) {
    drawStamps(ctx, stamps, tip, alpha);
    return;
  }

  // Çıkarmada ikinci uç sınırı büyütmez; kesişimde de sonuç çizginin içinde kalır.
  const { minX, minY, maxX, maxY } = stampBounds([stamps]);
  const base = ctx.getTransform();
  const corners = [
    base.transformPoint({ x: minX, y: minY }),
    base.transformPoint({ x: maxX, y: minY }),
    base.transformPoint({ x: minX, y: maxY }),
    base.transformPoint({ x: maxX, y: maxY }),
  ];
  // Cihaz pikselinde sınır; tuvalin dışı çizilmez.
  const bx = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
  const by = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
  const ex = Math.min(ctx.canvas.width, Math.ceil(Math.max(...corners.map((c) => c.x))));
  const ey = Math.min(ctx.canvas.height, Math.ceil(Math.max(...corners.map((c) => c.y))));
  const width = ex - bx;
  const height = ey - by;
  if (width <= 0 || height <= 0) return;
  const main = scratchOf(0, width, height);
  if (!main) {
    drawStamps(ctx, stamps, tip, alpha);
    return;
  }
  const local = new DOMMatrix([1, 0, 0, 1, -bx, -by]).multiply(base);
  const begin = (s: Context2D) => {
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.globalCompositeOperation = "source-over";
    s.globalAlpha = 1;
    s.clearRect(0, 0, width, height);
    s.setTransform(local);
  };
  const s = main.ctx;
  begin(s);
  drawStamps(s, stamps, tip, 1);

  // İkili fırça: ikinci ucun izi ayrı tuvalde birikir, sonra çizgiyi maskeler.
  if (dual && useDual) {
    const second = scratchOf(1, width, height);
    if (second) {
      begin(second.ctx);
      drawStamps(second.ctx, dual.stamps, dual.image, 1);
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = dual.mode === "intersect" ? "destination-in" : "destination-out";
      s.drawImage(second.canvas, 0, 0, width, height, 0, 0, width, height);
      s.setTransform(local);
    }
  }

  // Kâğıt dokusu katman koordinatında: katmana sabit (katman taşınınca onunla gider).
  if (grain && paper) {
    s.globalCompositeOperation = "destination-out";
    const pattern = s.createPattern(paper, "repeat");
    if (pattern) {
      pattern.setTransform(new DOMMatrix([grain.scale, 0, 0, grain.scale, 0, 0]));
      s.fillStyle = pattern;
      s.fillRect(minX, minY, maxX - minX, maxY - minY);
    }
  }
  s.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(main.canvas, 0, 0, width, height, bx, by, width, height);
  ctx.restore();
}
