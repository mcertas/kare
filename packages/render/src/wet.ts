import { wetPickup, type BrushStamp, type BrushWet } from "@kare/core";
import { drawStamps, type BrushImage } from "./brushes";
import { grainedImage, type BrushStampOptions } from "./grain";
import { createScratchCanvas, scratchContext, type ScratchContext } from "./scratch-canvas";

// Islak boya ve Smudge (v2.26, ADR 0073): damgalar sırayla basılır; her damgada fırçanın
// altındaki renk okunur, fırçanın taşıdığı boyayla karışır ve o renk basılır. Raster boyacısı ve
// boyarken önizleme (kaplama, çizimin kopyası üzerinde) aynı kodu kullanır. Doku ve ikili fırça
// varsa iz önce maskesiz karıştırılır, sonra değişen pikseller maskeyle eskisine karıştırılır.

/** Rengin bileşenleri: r, g, b 0–255; a 0–1. */
export interface Paint {
  r: number;
  g: number;
  b: number;
  a: number;
}

/**
 * Bir resimdeki dikdörtgenin ortalama rengi (saydamlığa göre ağırlıklı) ve ortalama saydamlığı;
 * dikdörtgen resmin içine kırpılır. Saf; test edilir.
 */
export function averagePaint(
  image: { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number },
  left: number,
  top: number,
  right: number,
  bottom: number,
): Paint {
  const x0 = Math.max(0, Math.floor(left));
  const y0 = Math.max(0, Math.floor(top));
  const x1 = Math.min(image.width, Math.ceil(right));
  const y1 = Math.min(image.height, Math.ceil(bottom));
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * image.width + x) * 4;
      const w = (image.data[i + 3] ?? 0) / 255;
      r += (image.data[i] ?? 0) * w;
      g += (image.data[i + 1] ?? 0) * w;
      b += (image.data[i + 2] ?? 0) * w;
      a += w;
      n++;
    }
  }
  return a > 0 && n > 0 ? { r: r / a, g: g / a, b: b / a, a: a / n } : { r: 0, g: 0, b: 0, a: 0 };
}

/** Damganın altındaki ortalama renk; hız için çapın ortasındaki en çok 32 × 32 piksel. */
function sampleUnder(ctx: ScratchContext, x: number, y: number, size: number): Paint {
  const half = Math.max(1, Math.min(16, size * 0.3));
  const x0 = Math.max(0, Math.floor(x - half));
  const y0 = Math.max(0, Math.floor(y - half));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(x + half));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(y + half));
  if (x1 <= x0 || y1 <= y0) return { r: 0, g: 0, b: 0, a: 0 };
  return averagePaint(ctx.getImageData(x0, y0, x1 - x0, y1 - y0), 0, 0, x1 - x0, y1 - y0);
}

/**
 * Fırçanın taşıdığı boya bir sonraki damgada alttakiyle karışır (saf; test edilir). Islak boyada
 * renk alttaki rengin saydamlığı ölçüsünde değişir, fırçanın kendisi hep opaktır; Smudge'da
 * saydamlık da taşınır (boş yere sürüklenen renk incelir).
 */
export function mixPaint(brush: Paint, under: Paint, pickup: number, smudge: boolean): Paint {
  const k = smudge ? pickup : pickup * under.a;
  const lerp = (a: number, b: number) => a + (b - a) * k;
  // Boş yerin rengi anlamsızdır: Smudge'da yalnızca saydamlık karışır.
  const color =
    smudge && under.a === 0
      ? brush
      : { r: lerp(brush.r, under.r), g: lerp(brush.g, under.g), b: lerp(brush.b, under.b) };
  return { ...color, a: smudge ? lerp(brush.a, under.a) : brush.a };
}

/** Damgaların cihaz pikselinde sınırı (tuvale kırpılmış); boşsa `null`. */
function stampBox(ctx: ScratchContext, stamps: readonly BrushStamp[], pad: number) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of stamps) {
    const r = s.size * pad;
    minX = Math.min(minX, s.x - r);
    minY = Math.min(minY, s.y - r);
    maxX = Math.max(maxX, s.x + r);
    maxY = Math.max(maxY, s.y + r);
  }
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(ctx.canvas.width, Math.ceil(maxX));
  const y1 = Math.min(ctx.canvas.height, Math.ceil(maxY));
  return x1 > x0 && y1 > y0 ? { x0, y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** CSS rengini RGB'ye çevirir (tuvalin kendi ayrıştırıcısıyla). */
function parseColor(ctx: ScratchContext, color: string): [number, number, number] {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
  ctx.clearRect(0, 0, 1, 1);
  ctx.restore();
  return [r, g, b];
}

/** Bir damgayı verilen renkle basar: fırça görüntüsü yalnızca biçim (siyah ve opak = boya). */
function depositStamp(
  ctx: ScratchContext,
  stamp: BrushStamp,
  shape: BrushImage,
  paint: Paint,
  alpha: number,
  scratch: ScratchContext,
) {
  const longest = Math.max(shape.width, shape.height) || 1;
  const w = (stamp.size * shape.width) / longest;
  const h = (stamp.size * shape.height) / longest;
  const side = Math.ceil(Math.hypot(w, h)) + 2;
  scratch.setTransform(1, 0, 0, 1, 0, 0);
  scratch.globalCompositeOperation = "source-over";
  scratch.clearRect(0, 0, side, side);
  scratch.translate(side / 2, side / 2);
  if (stamp.angle !== 0) scratch.rotate(stamp.angle);
  scratch.drawImage(shape, -w / 2, -h / 2, w, h);
  scratch.setTransform(1, 0, 0, 1, 0, 0);
  scratch.globalCompositeOperation = "source-in";
  scratch.fillStyle = `rgb(${Math.round(paint.r)}, ${Math.round(paint.g)}, ${Math.round(paint.b)})`;
  scratch.fillRect(0, 0, side, side);
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(
    scratch.canvas,
    0,
    0,
    side,
    side,
    stamp.x - side / 2,
    stamp.y - side / 2,
    side,
    side,
  );
  ctx.restore();
}

export interface WetOptions extends BrushStampOptions {
  /** Islak boyada fırçanın rengi (Smudge'da kullanılmaz). */
  readonly color: string;
  /** Damga aralığı (%; alma oranı buna göre ayarlanır). */
  readonly spacing: number;
  /** Fırçanın çapı (boyanın tükenme yolu buna göre). */
  readonly size: number;
  readonly wet?: BrushWet;
  /** Smudge'ın gücü (0–1); varsa boya getirilmez, alttaki renk sürüklenir. */
  readonly smudge?: number;
}

/**
 * Islak izin sürmekte olan durumu (v2.26, önizleme hızı): fırçanın taşıdığı boya, gidilen yol,
 * son damga ve ıslak boyanın okuduğu izden önceki resim. Önizleme her harekette bütün izi
 * yeniden basmak yerine yalnızca yeni damgaları bu durumdan devam ettirerek basar.
 */
export interface WetProgress {
  brush: Paint | null;
  travelled: number;
  previous: BrushStamp | null;
  /** Islak boyada izden önceki resim (Smudge o anki resmi okur: `null`). */
  before: ImageData | null;
  beforeX: number;
  beforeY: number;
}

/** İzin başındaki durum; ıslak boyada `ctx`'in (0, 0, width, height) kısmı saklanır. */
export function startWetProgress(
  ctx: ScratchContext,
  options: WetOptions,
  width: number,
  height: number,
): WetProgress {
  const smudge = options.smudge !== undefined;
  // Renk ayrı bir tuvalde okunur: parseColor tuvalin bir pikselini siler.
  const probe = createScratchCanvas(1, 1);
  const probeCtx = probe && scratchContext(probe);
  const [r, g, b] = probeCtx ? parseColor(probeCtx, options.color) : [0, 0, 0];
  return {
    brush: smudge ? null : { r, g, b, a: 1 },
    travelled: 0,
    previous: null,
    before: smudge || width <= 0 || height <= 0 ? null : ctx.getImageData(0, 0, width, height),
    beforeX: 0,
    beforeY: 0,
  };
}

/** Maskesiz ıslak iz: damgalar sırayla okunur, karışır ve basılır. */
function stampUnmasked(
  ctx: ScratchContext,
  stamps: readonly BrushStamp[],
  shape: BrushImage,
  options: WetOptions,
  progress?: WetProgress,
) {
  const largest = Math.max(1, ...stamps.map((s) => s.size));
  const side = Math.ceil(largest * 1.5) + 2;
  const canvas = createScratchCanvas(side, side);
  const scratch = canvas && scratchContext(canvas);
  if (!canvas || !scratch) return;
  const smudge = options.smudge;
  const pickup =
    smudge !== undefined ? 1 - smudge : wetPickup(options.wet?.mix ?? 0, options.spacing);
  const dilution = options.wet?.dilution ?? 0;
  const charge = options.wet?.charge ?? 0;
  // Islak boya izden önceki resmi okur (damgalar üst üste binince kendi boyasını okumasın);
  // Smudge ise o anki resmi okur, böylece sürüklenen renk de sürüklenir.
  let state = progress;
  if (!state) {
    const [r, g, b] = parseColor(scratch, options.color);
    const box = smudge === undefined ? stampBox(ctx, stamps, 1) : null;
    state = {
      brush: smudge !== undefined ? null : { r, g, b, a: 1 },
      travelled: 0,
      previous: null,
      before: box ? ctx.getImageData(box.x0, box.y0, box.w, box.h) : null,
      beforeX: box?.x0 ?? 0,
      beforeY: box?.y0 ?? 0,
    };
  }
  let { brush, travelled, previous } = state;
  const { before, beforeX, beforeY } = state;
  for (const stamp of stamps) {
    if (previous) travelled += Math.hypot(stamp.x - previous.x, stamp.y - previous.y);
    previous = stamp;
    const half = Math.max(1, Math.min(16, stamp.size * 0.3));
    const under = before
      ? averagePaint(
          before,
          stamp.x - half - beforeX,
          stamp.y - half - beforeY,
          stamp.x + half - beforeX,
          stamp.y + half - beforeY,
        )
      : sampleUnder(ctx, stamp.x, stamp.y, stamp.size);
    let alpha: number;
    if (smudge !== undefined) {
      brush = brush ? mixPaint(brush, under, pickup, true) : under;
      alpha = smudge * brush.a * stamp.opacity;
    } else {
      brush = mixPaint(brush ?? under, under, pickup, false);
      const fade = charge > 0 ? Math.max(0, 1 - travelled / (charge * options.size)) : 1;
      alpha = stamp.opacity * (1 - dilution) * fade;
    }
    if (alpha > 0.002) depositStamp(ctx, stamp, shape, brush, alpha, scratch);
  }
  state.brush = brush;
  state.travelled = travelled;
  state.previous = previous;
}

/**
 * Islak boya ve Smudge. `ctx` birim dönüşümle çizilir (raster çiziminin pikselleri). Damga
 * kipindeki doku fırça görüntüsüne işlenir; kâğıt dokusu ve ikili fırça, izin değiştirdiği
 * pikselleri eskisiyle maskeye göre karıştırarak uygulanır.
 */
export function stampWetStroke(
  ctx: ScratchContext,
  stamps: readonly BrushStamp[],
  shape: BrushImage,
  options: WetOptions,
  /**
   * Verilirse iz bu durumdan devam eder ve durum güncellenir (önizlemede yalnızca yeni damgalar).
   * Kâğıt dokusu ve ikili fırça bütün izi maskelediği için onlarda kullanılmaz.
   */
  progress?: WetProgress,
): void {
  if (stamps.length === 0) return;
  const { grain, grains = null, dual = null } = options;
  const grainMask = grain && grains?.mask(grain);
  const tip =
    grain && grainMask && grain.mode === "stamp"
      ? (grainedImage(shape, grainMask, grain) ?? shape)
      : shape;
  const paper = grain && grainMask && grain.mode === "paper" ? grainMask : null;
  const useDual = dual !== null && dual.stamps.length > 0;
  if (!paper && !useDual) {
    stampUnmasked(ctx, stamps, tip, options, progress);
    return;
  }
  const box = stampBox(ctx, stamps, 0.75);
  if (!box) return;
  const before = ctx.getImageData(box.x0, box.y0, box.w, box.h);
  stampUnmasked(ctx, stamps, tip, options);
  const after = ctx.getImageData(box.x0, box.y0, box.w, box.h);

  // Maske: tam opak; ikili fırça kesişim ya da oyma; kâğıt dokusu açık yerlerde siler.
  const maskCanvas = createScratchCanvas(box.w, box.h);
  const mask = maskCanvas && scratchContext(maskCanvas, { willReadFrequently: true });
  if (!maskCanvas || !mask) return;
  mask.fillStyle = "#000";
  mask.fillRect(0, 0, box.w, box.h);
  mask.setTransform(1, 0, 0, 1, -box.x0, -box.y0);
  if (dual && useDual) {
    const dualCanvas = createScratchCanvas(box.w, box.h);
    const second = dualCanvas && scratchContext(dualCanvas);
    if (dualCanvas && second) {
      second.setTransform(1, 0, 0, 1, -box.x0, -box.y0);
      drawStamps(second, dual.stamps, dual.image, 1);
      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.globalCompositeOperation =
        dual.mode === "intersect" ? "destination-in" : "destination-out";
      mask.drawImage(dualCanvas, 0, 0);
      mask.setTransform(1, 0, 0, 1, -box.x0, -box.y0);
    }
  }
  if (grain && paper) {
    mask.globalCompositeOperation = "destination-out";
    const pattern = mask.createPattern(paper, "repeat");
    if (pattern) {
      pattern.setTransform(new DOMMatrix([grain.scale, 0, 0, grain.scale, 0, 0]));
      mask.fillStyle = pattern;
      mask.fillRect(box.x0, box.y0, box.w, box.h);
    }
  }
  const m = mask.getImageData(0, 0, box.w, box.h).data;
  const out = blendByMask(before.data, after.data, m);
  ctx.putImageData(new ImageData(out, box.w, box.h), box.x0, box.y0);
}

/**
 * Eski ve yeni pikselleri maskeye göre karıştırır (saydamlıkla çarpılmış değerler üzerinden,
 * kenarlarda renk kaymasın). Saf; test edilir.
 */
export function blendByMask(
  before: Uint8ClampedArray,
  after: Uint8ClampedArray,
  mask: Uint8ClampedArray,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(before.length);
  for (let i = 0; i < before.length; i += 4) {
    const k = (mask[i + 3] ?? 0) / 255;
    const a0 = (before[i + 3] ?? 0) / 255;
    const a1 = (after[i + 3] ?? 0) / 255;
    const a = a0 + (a1 - a0) * k;
    out[i + 3] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) {
      const p =
        (before[i + c] ?? 0) * a0 + ((after[i + c] ?? 0) * a1 - (before[i + c] ?? 0) * a0) * k;
      out[i + c] = a > 0 ? Math.round(p / a) : 0;
    }
  }
  return out;
}
