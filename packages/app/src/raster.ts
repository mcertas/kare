import {
  autoColorRasterPixels,
  polylineDualStamps,
  polylineStamps,
  fillRasterPixels,
  type RasterAutoColorStep,
  type RasterLayer,
  type Rgba,
} from "@kare/core";
import {
  createBrushImages,
  createGrainImages,
  drawBrushStamps,
  stampWetStroke,
  createScratchCanvas,
  scratchContext,
  scratchToPng,
  type ScratchContext,
} from "@kare/render";
import {
  rasterPointScale,
  type RasterFill,
  type RasterPainter,
  type RasterSampler,
  type RasterStroke,
  type RasterStrokePoint,
} from "@kare/tools";

// Raster fırçasının piksel motoru (v2.0). Çizimin resmi tuvale açılır, iz yuvarlak damgalarla
// basılır (silgide "destination-out" ile silinir) ve sonuç PNG data URL olarak döner. Editör
// bunu tek bir komutla kaydeder; çekirdek tuvale hiç dokunmaz.

/** Damgalar arası aralık, fırça çapının oranı. */
const STAMP_SPACING = 0.15;

function loadImage(src: string): Promise<CanvasImageSource> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Couldn't read the drawing"));
    image.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't encode the drawing"));
    reader.readAsDataURL(blob);
  });
}

/** Örneğin yarıçapı: basınç inceltir, kalemin yatıklığı (v2.9) kalınlaştırır. */
const radiusAt = (stroke: RasterStroke, p: RasterStrokePoint) =>
  (stroke.size / 2) * rasterPointScale(p);

/** İçe aktarılmış fırçanın görüntüsü (data URL) bitmap olarak. */
async function loadBitmap(src: string): Promise<ImageBitmap> {
  return createImageBitmap(await (await fetch(src)).blob());
}

/**
 * Fırçalı iz (v2.26): vektör çizgilerle aynı damga hesabı (`polylineStamps`) ve fırça görüntüsü.
 * Renklendirilen fırça çizgi renginde basılır; silgide damgaların biçimi siler. Görüntü
 * yüklenemezse yuvarlak damgalara düşer.
 */
export async function stampBrushStroke(ctx: ScratchContext, stroke: RasterStroke): Promise<void> {
  const brush = stroke.brush;
  if (!brush) {
    stampStroke(ctx, stroke);
    return;
  }
  const bitmap = brush.src ? await loadBitmap(brush.src).catch(() => null) : null;
  // İkili fırçanın ikinci ucu dokümana yüklenmiş fırçaysa (v2.26).
  const dual = brush.settings.dual;
  const dualBitmap = brush.dualSrc ? await loadBitmap(brush.dualSrc).catch(() => null) : null;
  const images = createBrushImages((id) =>
    id === brush.id ? bitmap : id === dual?.brushId ? dualBitmap : null,
  );
  // Fırça dokusu (v2.26): dokümanın dokusuysa görüntüsü yüklenir; yerleşikler üretilir.
  const grainBitmap = brush.grainSrc ? await loadBitmap(brush.grainSrc).catch(() => null) : null;
  const grains = createGrainImages((id) =>
    id === brush.settings.grain?.textureId ? grainBitmap : null,
  );
  const image =
    brush.settings.tint || stroke.erase
      ? images.tinted(brush.id, stroke.erase ? "#000000" : stroke.color)
      : images.tip(brush.id);
  if (!image) {
    stampStroke(ctx, stroke);
    return;
  }
  const points = stroke.points.map((p) => ({ x: p.x, y: p.y, scale: rasterPointScale(p) }));
  const stamps = polylineStamps(points, stroke.size, brush.settings, brush.seed);
  const dualImage = dual ? images.tinted(dual.brushId, "#000000") : null;
  const masks = {
    grain: brush.settings.grain,
    grains,
    dual:
      dual && dualImage
        ? {
            stamps: polylineDualStamps(points, stroke.size, brush.settings, brush.seed),
            image: dualImage,
            mode: dual.mode,
          }
        : null,
  };
  // Islak boya ve Smudge (v2.26): damga damga alttaki rengi alır; doku ve ikili fırça maske olur.
  const wet = stroke.erase ? undefined : brush.settings.wet;
  if (stroke.smudge !== undefined || wet) {
    const shape = images.tinted(brush.id, "#000000");
    if (shape) {
      stampWetStroke(ctx, stamps, shape, {
        ...masks,
        color: stroke.color,
        spacing: brush.settings.spacing,
        size: stroke.size,
        ...(wet ? { wet } : {}),
        ...(stroke.smudge !== undefined ? { smudge: stroke.smudge } : {}),
      });
    }
  } else {
    ctx.save();
    ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
    drawBrushStamps(ctx, stamps, image, 1, masks);
    ctx.restore();
  }
  bitmap?.close();
  dualBitmap?.close();
  grainBitmap?.close();
}

/** İzi yuvarlak damgalarla basar; ardışık örnekler arasında çap yumuşakça değişir. */
export function stampStroke(ctx: ScratchContext, stroke: RasterStroke): void {
  ctx.save();
  ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
  ctx.fillStyle = stroke.erase ? "#000000" : stroke.color;
  const dot = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, r), 0, 2 * Math.PI);
    ctx.fill();
  };
  const [first, ...rest] = stroke.points;
  if (first) dot(first.x, first.y, radiusAt(stroke, first));
  let prev = first;
  for (const p of rest) {
    if (!prev) break;
    const r0 = radiusAt(stroke, prev);
    const r1 = radiusAt(stroke, p);
    const length = Math.hypot(p.x - prev.x, p.y - prev.y);
    const step = Math.max(0.5, Math.min(r0, r1) * 2 * STAMP_SPACING);
    const n = Math.max(1, Math.ceil(length / step));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      dot(prev.x + (p.x - prev.x) * t, prev.y + (p.y - prev.y) * t, r0 + (r1 - r0) * t);
    }
    prev = p;
  }
  ctx.restore();
}

/** CSS rengini (#rgb, #rrggbbaa, rgba(…)…) tuvale boyayıp RGBA olarak okur. */
function parseColor(ctx: ScratchContext, color: string): Rgba {
  ctx.save();
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
  ctx.restore();
  return [r, g, b, a];
}

/**
 * Boya kovası (v2.24): pikseller çekirdekteki saf `fillRasterPixels` ile hesaplanır. Hiçbir
 * piksel değişmiyorsa `false`.
 */
function fillOnCanvas(ctx: ScratchContext, width: number, height: number, fill: RasterFill) {
  const image = ctx.getImageData(0, 0, width, height);
  const probe = createScratchCanvas(1, 1);
  const probeCtx = probe && scratchContext(probe);
  if (!probeCtx) throw new Error("No canvas");
  const color = parseColor(probeCtx, fill.color);
  const next = fillRasterPixels(image, fill.x, fill.y, color, { gap: fill.gap });
  if (!next) return false;
  image.data.set(next);
  ctx.putImageData(image, 0, 0);
  return true;
}

/** Tarayıcı tuvaliyle çalışan raster boyayıcı. */
export function createRasterPainter(): RasterPainter {
  return async (src, width, height, edit) => {
    const canvas = createScratchCanvas(width, height);
    const ctx = canvas && scratchContext(canvas);
    if (!canvas || !ctx) throw new Error("No canvas");
    if (src !== "") ctx.drawImage(await loadImage(src), 0, 0, width, height);
    if ("kind" in edit) {
      if (!fillOnCanvas(ctx, width, height, edit)) return src;
    } else {
      await stampBrushStroke(ctx, edit);
    }
    return blobToDataUrl(await scratchToPng(canvas));
  };
}

/** Çizimin pikselleri (boş çizim saydam). */
async function decodePixels(src: string, width: number, height: number): Promise<ImageData> {
  const canvas = createScratchCanvas(width, height);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) throw new Error("No canvas");
  if (src !== "") ctx.drawImage(await loadImage(src), 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

async function encodePixels(pixels: Uint8ClampedArray, width: number, height: number) {
  const canvas = createScratchCanvas(width, height);
  const ctx = canvas && scratchContext(canvas);
  if (!canvas || !ctx) throw new Error("No canvas");
  const image = ctx.createImageData(width, height);
  image.data.set(pixels);
  ctx.putImageData(image, 0, 0);
  return blobToDataUrl(await scratchToPng(canvas));
}

/**
 * Raster otomatik renklendirme (v2.25): plandaki her adımda kaynak çizimin renkleri hedefe
 * taşınır; zincirde bir önceki adımın boyadığı çizim sonrakinin kaynağıdır. Değişen çizimlerin
 * yeni resimleri döner (tek komutla kaydedilir).
 */
export async function autoColorRasterLayer(
  layer: RasterLayer,
  steps: readonly RasterAutoColorStep[],
  gap: number,
): Promise<{ sources: Map<string, string>; filled: number; drawings: number }> {
  const { width, height } = layer;
  const pixels = new Map<string, ImageData>();
  const pixelsOf = async (id: string) => {
    const hit = pixels.get(id);
    if (hit) return hit;
    const src = layer.drawings.find((d) => d.id === id)?.src ?? "";
    const decoded = await decodePixels(src, width, height);
    pixels.set(id, decoded);
    return decoded;
  };
  const changed = new Set<string>();
  let filled = 0;
  for (const step of steps) {
    const source = await pixelsOf(step.sourceId);
    const target = await pixelsOf(step.targetId);
    const result = autoColorRasterPixels(source, target, { gap });
    if (!result) continue;
    target.data.set(result.pixels);
    changed.add(step.targetId);
    filled += result.filled;
  }
  const sources = new Map<string, string>();
  for (const id of changed) {
    const image = pixels.get(id);
    if (image) sources.set(id, await encodePixels(image.data, width, height));
  }
  return { sources, filled, drawings: changed.size };
}

/** Raster pikselinin rengini okuyan işlev (v2.25, Alt+tık): saydam pikselde `null`. */
export function createRasterSampler(): RasterSampler {
  return async (src, width, height, x, y) => {
    if (src === "") return null;
    const image = await decodePixels(src, width, height);
    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    const [r = 0, g = 0, b = 0, a = 0] = image.data.slice(i, i + 4);
    if (a < 128) return null;
    const hex = (v: number) => v.toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  };
}
