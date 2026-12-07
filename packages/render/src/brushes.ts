import {
  brushDualStamps,
  brushStamps,
  seededRandom,
  strokeRuns,
  type BrushStamp,
  type ResolvedShape,
} from "@kare/core";
import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";

// Fırça görüntüleri ve damga çizimi. Yerleşik fırçaların görüntüleri burada, tohumlu rastgele
// sayılarla (her açılışta aynı) üretilir: saydam zemin üstünde siyah; siyah = çizgi renginde
// tam opak. Renklendirilmiş kopyalar renge göre önbelleklenir.

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type BrushImage = ScratchCanvas | ImageBitmap;

/** Fırça görüntülerinin kenarı, piksel. Damgalar bundan küçültülerek ya da büyütülerek basılır. */
const TIP_SIZE = 128;

type TipPainter = (ctx: Context2D, size: number) => void;

const circle = (ctx: Context2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
};

/** Yerleşik fırçaların görüntüleri. */
const TIPS: Readonly<Record<string, TipPainter>> = {
  "builtin:soft-round": (ctx, size) => {
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.5, "rgba(0,0,0,0.65)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  },
  "builtin:pencil": (ctx, size) => {
    // Grenli: çember içinde küçük, farklı koyulukta noktalar.
    const random = seededRandom(17);
    const c = size / 2;
    for (let i = 0; i < 420; i++) {
      const r = Math.sqrt(random()) * c * 0.92;
      const a = random() * 2 * Math.PI;
      ctx.fillStyle = `rgba(0,0,0,${0.15 + random() * 0.55})`;
      circle(ctx, c + Math.cos(a) * r, c + Math.sin(a) * r, size * (0.012 + random() * 0.02));
    }
  },
  "builtin:ink": (ctx, size) => {
    ctx.fillStyle = "#000";
    circle(ctx, size / 2, size / 2, size * 0.48);
  },
  "builtin:chalk": (ctx, size) => {
    // Tebeşir: pürüzlü kenarlı yatay leke; içinde yatay sürtme izleri (kâğıdın dokusu) ve
    // iri boşluklar. Damgalar çizgi yönüne döndüğünden izler çizgi boyunca uzanır.
    const random = seededRandom(29);
    const c = size / 2;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    const corners = 36;
    for (let i = 0; i < corners; i++) {
      const a = (i / corners) * 2 * Math.PI;
      const r = c * (0.55 + random() * 0.42);
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r * 0.9;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.4 + random() * 0.5})`;
      const y = random() * size;
      const h = size * (0.01 + random() * 0.02);
      const x = random() * size * 0.5;
      ctx.fillRect(x, y, size * (0.3 + random() * 0.6), h);
    }
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.5 + random() * 0.5})`;
      circle(ctx, random() * size, random() * size, size * (0.015 + random() * 0.035));
    }
    ctx.globalCompositeOperation = "source-over";
  },
  "builtin:dots": (ctx, size) => {
    ctx.fillStyle = "#000";
    circle(ctx, size / 2, size / 2, size * 0.45);
  },
};

/** CSS rengini RGB'ye çevirir (tarayıcının kendi ayrıştırıcısıyla). */
function parseColor(ctx: Context2D, color: string): [number, number, number] {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
  ctx.clearRect(0, 0, 1, 1);
  return [r, g, b];
}

/**
 * Fırça görüntüleri: yerleşikler üretilir; diğerleri (içe aktarılan PNG'ler) `external`
 * fonksiyonundan gelir. Renklendirilmiş kopyalar renge göre önbelleklenir.
 */
export function createBrushImages(external: (id: string) => BrushImage | null = () => null) {
  const tips = new Map<string, BrushImage | null>();
  const tinted = new Map<string, BrushImage | null>();

  const tip = (id: string): BrushImage | null => {
    if (!tips.has(id)) {
      const painter = TIPS[id];
      const canvas = painter ? createScratchCanvas(TIP_SIZE) : null;
      const ctx = canvas && scratchContext(canvas);
      if (canvas && ctx && painter) painter(ctx, TIP_SIZE);
      tips.set(id, painter ? canvas : null);
    }
    return tips.get(id) ?? external(id);
  };

  return {
    /** Fırçanın kendi görüntüsü (renklendirilmemiş). */
    tip,
    /**
     * Çizgi rengiyle renklendirilmiş görüntü (Moho gibi): pikselin opaklığı, saydamlığı ile
     * koyuluğunun çarpımıdır; siyah ve opak kısım çizgi renginde tam görünür, beyaz ve saydam
     * kısım görünmez.
     */
    tinted(id: string, color: string): BrushImage | null {
      const key = `${id}|${color}`;
      if (tinted.has(key)) return tinted.get(key) ?? null;
      const source = tip(id);
      const canvas = source && createScratchCanvas(source.width, source.height);
      const ctx = canvas && scratchContext(canvas, { willReadFrequently: true });
      if (!source || !canvas || !ctx) return null;
      const [r, g, b] = parseColor(ctx, color);
      ctx.drawImage(source, 0, 0);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const px = image.data;
      for (let i = 0; i < px.length; i += 4) {
        const lum =
          (0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0)) / 255;
        px[i + 3] = Math.round((px[i + 3] ?? 0) * (1 - lum));
        px[i] = r;
        px[i + 1] = g;
        px[i + 2] = b;
      }
      ctx.putImageData(image, 0, 0);
      tinted.set(key, canvas);
      return canvas;
    },
    /** İçe aktarılan bir fırçanın görüntüsü değişince önbelleği temizler. */
    forget(id: string) {
      tips.delete(id);
      for (const key of [...tinted.keys()]) if (key.startsWith(`${id}|`)) tinted.delete(key);
    },
  };
}

export type BrushImages = ReturnType<typeof createBrushImages>;

interface StampCache {
  readonly width: number;
  readonly settings: unknown;
  readonly frame: number;
  readonly stamps: readonly BrushStamp[];
}

/** Konturlar değişmedikçe damgalar yeniden hesaplanmaz (canlanmayan şekiller her karede aynı). */
const stampCache = new WeakMap<object, StampCache>();

/** Şeklin fırça damgaları (önbellekli). Kararsız fırçada kare tohuma girer. */
export function shapeStamps(shape: ResolvedShape, frame: number): readonly BrushStamp[] {
  const brush = shape.style.brush;
  if (!brush) return [];
  const { settings } = brush;
  const width = shape.style.strokeWidth;
  const frameKey = settings.stable ? 0 : Math.floor(frame);
  const cached = stampCache.get(shape.contours);
  if (
    cached &&
    cached.width === width &&
    cached.settings === settings &&
    cached.frame === frameKey
  ) {
    return cached.stamps;
  }
  // Çizgi açılması varsa yalnızca açılmış kısım basılır.
  const contours = shape.strokeContours ?? shape.contours;
  const stamps = brushStamps(contours.flatMap(strokeRuns), width, settings, shape.id, frame);
  stampCache.set(shape.contours, { width, settings, frame: frameKey, stamps });
  return stamps;
}

const dualCache = new WeakMap<object, StampCache>();

/** İkili fırçanın ikinci ucunun damgaları (v2.26, önbellekli); ikili fırça yoksa boş. */
export function shapeDualStamps(shape: ResolvedShape, frame: number): readonly BrushStamp[] {
  const brush = shape.style.brush;
  if (!brush?.settings.dual) return [];
  const { settings } = brush;
  const width = shape.style.strokeWidth;
  const frameKey = settings.stable ? 0 : Math.floor(frame);
  const cached = dualCache.get(shape.contours);
  if (
    cached &&
    cached.width === width &&
    cached.settings === settings &&
    cached.frame === frameKey
  ) {
    return cached.stamps;
  }
  const contours = shape.strokeContours ?? shape.contours;
  const stamps = brushDualStamps(contours.flatMap(strokeRuns), width, settings, shape.id, frame);
  dualCache.set(shape.contours, { width, settings, frame: frameKey, stamps });
  return stamps;
}

/** Damgaları geçerli dönüşümle (katman koordinatı) basar. */
export function drawStamps(
  ctx: Context2D,
  stamps: readonly BrushStamp[],
  image: BrushImage,
  alpha: number,
) {
  const base = ctx.getTransform();
  // Kare olmayan görüntünün uzun kenarı damga boyutudur; oranı korunur.
  const longest = Math.max(image.width, image.height) || 1;
  const kx = image.width / longest;
  const ky = image.height / longest;
  for (const s of stamps) {
    ctx.setTransform(base);
    ctx.translate(s.x, s.y);
    if (s.angle !== 0) ctx.rotate(s.angle);
    ctx.globalAlpha = alpha * s.opacity;
    const w = s.size * kx;
    const h = s.size * ky;
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
  }
  ctx.setTransform(base);
  ctx.globalAlpha = alpha;
}
