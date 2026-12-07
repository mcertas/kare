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

/** Açıklık değerlerinden maske: siyah, saydamlığı kaldırılacak boya miktarı. */
function maskFromValues(values: Float32Array, size: number, grain: BrushGrain) {
  const canvas = createScratchCanvas(size, size);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) return null;
  const image = ctx.createImageData(size, size);
  const px = image.data;
  for (let i = 0; i < values.length; i++) {
    const light = grain.invert ? 1 - (values[i] ?? 0) : (values[i] ?? 0);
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
    image.data[i * 4 + 3] = Math.round(255 * grain.depth * (grain.invert ? 1 - v : v));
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
      const key = `${grain.textureId}|${grain.depth}|${grain.invert}`;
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

function grainedTip(image: BrushImage, mask: ScratchCanvas, grain: BrushGrain) {
  const key = `${grain.textureId}|${grain.depth}|${grain.invert}|${grain.scale}`;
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

/** Kâğıt kipinin ara tuvali (her çizgi için yeniden kullanılır, gerekirse büyür). */
let paperCanvas: ScratchCanvas | null = null;

function paperScratch(width: number, height: number) {
  if (!paperCanvas || paperCanvas.width < width || paperCanvas.height < height) {
    paperCanvas = createScratchCanvas(
      Math.max(width, paperCanvas?.width ?? 0),
      Math.max(height, paperCanvas?.height ?? 0),
    );
  }
  const ctx = paperCanvas && scratchContext(paperCanvas);
  return paperCanvas && ctx ? { canvas: paperCanvas, ctx } : null;
}

/**
 * Damgaları dokuyla basar (vektör çizgi, raster boya ve önizleme ortak). Doku yoksa ya da
 * maskesi henüz hazır değilse düz `drawStamps`.
 */
export function drawBrushStamps(
  ctx: Context2D,
  stamps: readonly BrushStamp[],
  image: BrushImage,
  alpha: number,
  grain: BrushGrain | undefined,
  grains: GrainImages | null,
): void {
  const mask = grain && grains?.mask(grain);
  if (!grain || !mask || stamps.length === 0) {
    drawStamps(ctx, stamps, image, alpha);
    return;
  }
  if (grain.mode === "stamp") {
    drawStamps(ctx, stamps, grainedTip(image, mask, grain) ?? image, alpha);
    return;
  }

  // Kâğıt: çizginin katman koordinatındaki sınırı (döndürülmüş damga köşeleri dahil).
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of stamps) {
    const r = s.size * 0.71;
    minX = Math.min(minX, s.x - r);
    minY = Math.min(minY, s.y - r);
    maxX = Math.max(maxX, s.x + r);
    maxY = Math.max(maxY, s.y + r);
  }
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
  const scratch = paperScratch(width, height);
  if (!scratch) {
    drawStamps(ctx, stamps, image, alpha);
    return;
  }
  const s = scratch.ctx;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = "source-over";
  s.globalAlpha = 1;
  s.clearRect(0, 0, width, height);
  s.setTransform(new DOMMatrix([1, 0, 0, 1, -bx, -by]).multiply(base));
  drawStamps(s, stamps, image, 1);
  // Maske katman koordinatında: doku katmana sabit (katman taşınınca onunla gider).
  s.globalCompositeOperation = "destination-out";
  const pattern = s.createPattern(mask, "repeat");
  if (pattern) {
    pattern.setTransform(new DOMMatrix([grain.scale, 0, 0, grain.scale, 0, 0]));
    s.fillStyle = pattern;
    s.fillRect(minX, minY, maxX - minX, maxY - minY);
  }
  s.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(scratch.canvas, 0, 0, width, height, bx, by, width, height);
  ctx.restore();
}
