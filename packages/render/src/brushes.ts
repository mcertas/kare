import { brushStamps, seededRandom, type BrushStamp, type ResolvedShape } from "@kare/core";

// Fırça görüntüleri ve damga çizimi. Yerleşik fırçaların görüntüleri burada, tohumlu rastgele
// sayılarla (her açılışta aynı) üretilir: saydam zemin üstünde siyah; siyah = çizgi renginde
// tam opak. Renklendirilmiş kopyalar renge göre önbelleklenir.

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type BrushImage = OffscreenCanvas | ImageBitmap;

/** Fırça görüntülerinin kenarı, piksel. Damgalar bundan küçültülerek ya da büyütülerek basılır. */
const TIP_SIZE = 128;

type TipPainter = (ctx: OffscreenCanvasRenderingContext2D, size: number) => void;

const circle = (ctx: OffscreenCanvasRenderingContext2D, x: number, y: number, r: number) => {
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
    // Pürüzlü leke: düzensiz kenarlı çokgen, içinde rastgele boşluklar.
    const random = seededRandom(29);
    const c = size / 2;
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.beginPath();
    const corners = 28;
    for (let i = 0; i < corners; i++) {
      const a = (i / corners) * 2 * Math.PI;
      const r = c * (0.62 + random() * 0.34);
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.3 + random() * 0.7})`;
      circle(ctx, random() * size, random() * size, size * (0.01 + random() * 0.035));
    }
    ctx.globalCompositeOperation = "source-over";
  },
  "builtin:dots": (ctx, size) => {
    ctx.fillStyle = "#000";
    circle(ctx, size / 2, size / 2, size * 0.45);
  },
};

function createCanvas(size: number): OffscreenCanvas | null {
  return typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(size, size);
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
      const canvas = painter ? createCanvas(TIP_SIZE) : null;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx && painter) painter(ctx, TIP_SIZE);
      tips.set(id, painter ? canvas : null);
    }
    return tips.get(id) ?? external(id);
  };

  return {
    /** Fırçanın kendi görüntüsü (renklendirilmemiş). */
    tip,
    /** Çizgi rengiyle renklendirilmiş görüntü: görüntünün saydamlığı korunur, renk değişir. */
    tinted(id: string, color: string): BrushImage | null {
      const key = `${id}|${color}`;
      if (tinted.has(key)) return tinted.get(key) ?? null;
      const source = tip(id);
      if (!source) return null;
      const canvas = createCanvas(Math.max(source.width, source.height));
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return null;
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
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
  const stamps = brushStamps(shape.contours, width, settings, shape.id, frame);
  stampCache.set(shape.contours, { width, settings, frame: frameKey, stamps });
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
  for (const s of stamps) {
    ctx.setTransform(base);
    ctx.translate(s.x, s.y);
    if (s.angle !== 0) ctx.rotate(s.angle);
    ctx.globalAlpha = alpha * s.opacity;
    ctx.drawImage(image, -s.size / 2, -s.size / 2, s.size, s.size);
  }
  ctx.setTransform(base);
  ctx.globalAlpha = alpha;
}
