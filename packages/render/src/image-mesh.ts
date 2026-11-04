import type { ImageMesh } from "@kare/core";
import type { Mat2D, Vec2 } from "@kare/geometry";

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// Bükülmüş resim: ızgaranın her hücresi iki üçgen olarak çizilir. Her üçgende kaynak üçgeni
// hedefe taşıyan afin dönüşüm kurulur, hedef üçgen kırpılır ve resmin yalnızca hücreyi
// içeren parçası çizilir. Komşu üçgenler arasında ince boşluk (dikiş) görünmesin diye
// kırpma üçgeni ekran pikselinin bir kısmı kadar dışa büyütülür.

/** Dikiş payı, cihaz pikseli. */
const SEAM_PX = 0.6;

/** `a0, a1, a2` üçgenini `b0, b1, b2` üçgenine taşıyan afin dönüşüm; dejenere üçgende `null`. */
export function triangleAffine(
  a0: Vec2,
  a1: Vec2,
  a2: Vec2,
  b0: Vec2,
  b1: Vec2,
  b2: Vec2,
): Mat2D | null {
  const ax = a1.x - a0.x;
  const ay = a1.y - a0.y;
  const bx = a2.x - a0.x;
  const by = a2.y - a0.y;
  const det = ax * by - bx * ay;
  if (Math.abs(det) < 1e-12) return null;
  // Kaynak kenarlarının tersi × hedef kenarları.
  const i00 = by / det;
  const i01 = -bx / det;
  const i10 = -ay / det;
  const i11 = ax / det;
  const ux = b1.x - b0.x;
  const uy = b1.y - b0.y;
  const vx = b2.x - b0.x;
  const vy = b2.y - b0.y;
  const a = ux * i00 + vx * i10;
  const b = uy * i00 + vy * i10;
  const c = ux * i01 + vx * i11;
  const d = uy * i01 + vy * i11;
  return [a, b, c, d, b0.x - a * a0.x - c * a0.y, b0.y - b * a0.x - d * a0.y];
}

/** Üçgeni ağırlık merkezinden `pad` kadar dışa büyütür. */
function grow(points: readonly [Vec2, Vec2, Vec2], pad: number): Vec2[] {
  const cx = (points[0].x + points[1].x + points[2].x) / 3;
  const cy = (points[0].y + points[1].y + points[2].y) / 3;
  return points.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const length = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / length) * pad, y: p.y + (dy / length) * pad };
  });
}

/**
 * Resmi bükülmüş ızgarasıyla çizer. Bağlamın dönüşümü katman koordinatındadır (düz
 * `drawImage(image, 0, 0, width, height)` ile aynı).
 */
export function drawImageMesh(
  ctx: Context2D,
  image: ImageBitmap,
  width: number,
  height: number,
  mesh: ImageMesh,
) {
  const { cols, rows, points } = mesh;
  const t = ctx.getTransform();
  const scale = Math.sqrt(Math.abs(t.a * t.d - t.b * t.c)) || 1;
  const pad = SEAM_PX / scale;
  const cw = width / cols;
  const ch = height / rows;
  const sx = image.width / width;
  const sy = image.height / height;
  const at = (i: number, j: number) => points[j * (cols + 1) + i];
  const rest = (i: number, j: number): Vec2 => ({ x: i * cw, y: j * ch });

  const triangle = (src: [Vec2, Vec2, Vec2], dst: [Vec2, Vec2, Vec2]) => {
    const m = triangleAffine(src[0], src[1], src[2], dst[0], dst[1], dst[2]);
    if (!m) return;
    const clip = grow(dst, pad);
    ctx.save();
    ctx.beginPath();
    clip.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip();
    ctx.transform(...m);
    // Yalnızca hücrenin (onda bir payla) kaynağı çizilir; bütün resmi her üçgende çizmek yavaş.
    const x0 = Math.max(0, Math.min(src[0].x, src[1].x, src[2].x) - cw * 0.1);
    const y0 = Math.max(0, Math.min(src[0].y, src[1].y, src[2].y) - ch * 0.1);
    const x1 = Math.min(width, Math.max(src[0].x, src[1].x, src[2].x) + cw * 0.1);
    const y1 = Math.min(height, Math.max(src[0].y, src[1].y, src[2].y) + ch * 0.1);
    ctx.drawImage(
      image,
      x0 * sx,
      y0 * sy,
      (x1 - x0) * sx,
      (y1 - y0) * sy,
      x0,
      y0,
      x1 - x0,
      y1 - y0,
    );
    ctx.restore();
  };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p00 = at(i, j);
      const p10 = at(i + 1, j);
      const p01 = at(i, j + 1);
      const p11 = at(i + 1, j + 1);
      if (!p00 || !p10 || !p01 || !p11) continue;
      triangle([rest(i, j), rest(i + 1, j), rest(i, j + 1)], [p00, p10, p01]);
      triangle([rest(i + 1, j), rest(i + 1, j + 1), rest(i, j + 1)], [p10, p11, p01]);
    }
  }
}
