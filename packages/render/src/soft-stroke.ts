import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// Raster fırçasının düz izi (ADR 0090). Her pikselin kaplaması izin orta çizgisine uzaklığından
// hesaplanır: kenar yumuşak ve tırtıksızdır, kalınlık ve koyuluk örnekler arasında kesintisiz
// değişir, iz kendi üstünden geçince koyulaşmaz. Çizerken ve resme işlerken aynı hesap kullanılır.

/** İzin bir örneği: yarıçap ve koyuluk (0–1), hepsi boyanan yüzeyin pikselinde. */
export interface SoftPoint {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly opacity: number;
}

/** Kenarın yumuşaklığı: en az bir piksel, kalın çizgide biraz daha geniş. */
const edgeOf = (radius: number) => 1 + Math.min(0.8, radius * 0.35);

/** Boyanan alan: `data` satır satır 0–255 kaplama. */
export interface Coverage {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/** İzin kaplaması; `width × height` yüzeyin dışı hesaplanmaz. Hiç görünmüyorsa `null`. */
export function strokeCoverage(
  points: readonly SoftPoint[],
  width: number,
  height: number,
): Coverage | null {
  if (points.length === 0) return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    const reach = Math.max(0.5, p.radius) + edgeOf(p.radius);
    left = Math.min(left, p.x - reach);
    top = Math.min(top, p.y - reach);
    right = Math.max(right, p.x + reach);
    bottom = Math.max(bottom, p.y + reach);
  }
  const x0 = Math.max(0, Math.floor(left));
  const y0 = Math.max(0, Math.floor(top));
  const x1 = Math.min(width, Math.ceil(right));
  const y1 = Math.min(height, Math.ceil(bottom));
  const w = x1 - x0;
  const h = y1 - y0;
  if (!(w > 0) || !(h > 0)) return null;
  const data = new Uint8ClampedArray(w * h);
  const count = Math.max(1, points.length - 1);
  for (let i = 0; i < count; i++) {
    const a = points[i] as SoftPoint;
    const b = points[i + 1] ?? a;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = dx * dx + dy * dy;
    const big = Math.max(a.radius, b.radius);
    const reach = Math.max(0.5, big) + edgeOf(big);
    const px0 = Math.max(x0, Math.floor(Math.min(a.x, b.x) - reach));
    const px1 = Math.min(x1, Math.ceil(Math.max(a.x, b.x) + reach));
    const py0 = Math.max(y0, Math.floor(Math.min(a.y, b.y) - reach));
    const py1 = Math.min(y1, Math.ceil(Math.max(a.y, b.y) + reach));
    for (let py = py0; py < py1; py++) {
      const cy = py + 0.5 - a.y;
      let at = (py - y0) * w + px0 - x0;
      for (let px = px0; px < px1; px++, at++) {
        const cx = px + 0.5 - a.x;
        const t = l === 0 ? 0 : Math.min(1, Math.max(0, (cx * dx + cy * dy) / l));
        const ex = cx - t * dx;
        const ey = cy - t * dy;
        const r = a.radius + (b.radius - a.radius) * t;
        // Yarım pikselden ince çizgi daha ince çizilemez; onun yerine soluklaşır.
        const thin = Math.max(0.5, r);
        const edge = edgeOf(r);
        const d = (thin + edge / 2 - Math.sqrt(ex * ex + ey * ey)) / edge;
        if (d <= 0) continue;
        const ramp = d >= 1 ? 1 : d * d * (3 - 2 * d);
        const alpha = a.opacity + (b.opacity - a.opacity) * t;
        const value = 255 * ramp * alpha * Math.min(1, r / 0.5);
        if (value > (data[at] ?? 0)) data[at] = value;
      }
    }
  }
  return { x: x0, y: y0, width: w, height: h, data };
}

/** Önizlemede bu yarıçaptan (piksel) kalın izler küçültülmüş hesaplanır: akıcı kalsın. */
const MAX_FAST_RADIUS = 40;

let scratch: ScratchCanvas | null = null;

/**
 * İzi boyar; noktalar `ctx`'nin kendi (dönüşümsüz) pikselindedir. Silgi için bağlamın birleştirme
 * kipini çağıran ayarlar. `fast`: çok kalın izde önizleme küçük boyda hesaplanır.
 */
export function drawSoftStroke(
  ctx: Context2D,
  points: readonly SoftPoint[],
  color: string,
  fast = false,
): void {
  const widest = Math.max(0, ...points.map((p) => p.radius));
  const k = fast && widest > MAX_FAST_RADIUS ? MAX_FAST_RADIUS / widest : 1;
  const scaled =
    k === 1
      ? points
      : points.map((p) => ({ x: p.x * k, y: p.y * k, radius: p.radius * k, opacity: p.opacity }));
  const area = strokeCoverage(
    scaled,
    Math.ceil(ctx.canvas.width * k),
    Math.ceil(ctx.canvas.height * k),
  );
  if (!area) return;
  const { width, height, data } = area;
  if (!scratch || scratch.width < width || scratch.height < height) {
    scratch = createScratchCanvas(
      Math.max(width, scratch?.width ?? 0),
      Math.max(height, scratch?.height ?? 0),
    );
  }
  const work = scratch && scratchContext(scratch);
  if (!scratch || !work) return;
  work.setTransform(1, 0, 0, 1, 0, 0);
  work.globalCompositeOperation = "source-over";
  work.globalAlpha = 1;
  const image = work.createImageData(width, height);
  for (let i = 0; i < data.length; i++) image.data[i * 4 + 3] = data[i] ?? 0;
  work.putImageData(image, 0, 0);
  // Kaplama saydamlıkta; renk onun içine dolar.
  work.globalCompositeOperation = "source-in";
  work.fillStyle = color;
  work.save();
  work.beginPath();
  work.rect(0, 0, width, height);
  work.clip();
  work.fillRect(0, 0, width, height);
  work.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scratch, 0, 0, width, height, area.x / k, area.y / k, width / k, height / k);
  ctx.restore();
}
