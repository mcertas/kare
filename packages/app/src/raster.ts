import {
  createScratchCanvas,
  scratchContext,
  scratchToPng,
  type ScratchContext,
} from "@kare/render";
import {
  TILT_WIDEN,
  type RasterPainter,
  type RasterStroke,
  type RasterStrokePoint,
} from "@kare/tools";

// Raster fırçasının piksel motoru (v2.0). Çizimin resmi tuvale açılır, iz yuvarlak damgalarla
// basılır (silgide "destination-out" ile silinir) ve sonuç PNG data URL olarak döner. Editör
// bunu tek bir komutla kaydeder; çekirdek tuvale hiç dokunmaz.

/** Damgalar arası aralık, fırça çapının oranı. */
const STAMP_SPACING = 0.15;
/** Kalem basıncının çapa etkisi: 0 basınçta çapın bu oranı. */
const MIN_PRESSURE_SIZE = 0.2;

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
  (stroke.size / 2) *
  (p.pressure === undefined ? 1 : MIN_PRESSURE_SIZE + (1 - MIN_PRESSURE_SIZE) * p.pressure) *
  (1 + TILT_WIDEN * Math.min(1, Math.max(0, p.tilt ?? 0)));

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

/** Tarayıcı tuvaliyle çalışan raster boyayıcı. */
export function createRasterPainter(): RasterPainter {
  return async (src, width, height, stroke) => {
    const canvas = createScratchCanvas(width, height);
    const ctx = canvas && scratchContext(canvas);
    if (!canvas || !ctx) throw new Error("No canvas");
    if (src !== "") ctx.drawImage(await loadImage(src), 0, 0, width, height);
    stampStroke(ctx, stroke);
    return blobToDataUrl(await scratchToPng(canvas));
  };
}
