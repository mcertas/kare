import type { ImageMesh } from "@kare/core";
import type { Mat2D, Vec2 } from "@kare/geometry";

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// Bükülmüş resim: ızgaranın her hücresi iki üçgen olarak çizilir. Her üçgende kaynak üçgeni
// hedefe taşıyan afin dönüşüm kurulur, hedef üçgen kırpılır ve resmin yalnızca hücreyi
// içeren parçası çizilir. Komşu üçgenler arasında ince boşluk (dikiş) görünmesin diye
// kırpma üçgeni ekran pikselinin bir kısmı kadar dışa büyütülür.

/** Dikiş payı, cihaz pikseli. */
const SEAM_PX = 0.5;
/** Bu kadar (cihaz pikseli) sapma hâlâ düzdür: hücreler tek parça çizilir. */
const FLAT_PX = 0.05;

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

/** Üçgenin her kenarını `pad` kadar dışa taşır (iç teğet çemberinin merkezinden büyüterek). */
export function growTriangle([a, b, c]: readonly [Vec2, Vec2, Vec2], pad: number): Vec2[] {
  const la = Math.hypot(b.x - c.x, b.y - c.y);
  const lb = Math.hypot(a.x - c.x, a.y - c.y);
  const lc = Math.hypot(a.x - b.x, a.y - b.y);
  const round = la + lb + lc || 1;
  const x = (la * a.x + lb * b.x + lc * c.x) / round;
  const y = (la * a.y + lb * b.y + lc * c.y) / round;
  const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  // İç yarıçap = 2 · alan / çevre; iğne gibi üçgende köşe uzağa fırlamasın.
  const k = Math.min(3, 1 + (pad * round) / Math.max(area, 1e-9));
  return [a, b, c].map((p) => ({ x: x + (p.x - x) * k, y: y + (p.y - y) * k }));
}

/** Paralelkenarın (`o` köşesi, `u` ve `v` kenarları) her kenarını `pad` kadar dışa taşır. */
function growQuad(o: Vec2, u: Vec2, v: Vec2, pad: number): Vec2[] {
  const lu = Math.hypot(u.x, u.y) || 1;
  const lv = Math.hypot(v.x, v.y) || 1;
  const sine = Math.max(0.2, Math.abs(u.x * v.y - u.y * v.x) / (lu * lv));
  const du = { x: (u.x / lu) * (pad / sine), y: (u.y / lu) * (pad / sine) };
  const dv = { x: (v.x / lv) * (pad / sine), y: (v.y / lv) * (pad / sine) };
  return [
    { x: o.x - du.x - dv.x, y: o.y - du.y - dv.y },
    { x: o.x + u.x + du.x - dv.x, y: o.y + u.y + du.y - dv.y },
    { x: o.x + u.x + v.x + du.x + dv.x, y: o.y + u.y + v.y + du.y + dv.y },
    { x: o.x + v.x - du.x + dv.x, y: o.y + v.y - du.y + dv.y },
  ];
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

  /** `src` köşelerini `dst`'ye taşıyan dönüşümle `clip` içini boyar. */
  const paint = (
    src: readonly [Vec2, Vec2, Vec2],
    dst: readonly [Vec2, Vec2, Vec2],
    clip: readonly Vec2[],
  ) => {
    const m = triangleAffine(src[0], src[1], src[2], dst[0], dst[1], dst[2]);
    if (!m) return;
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

  const triangle = (src: readonly [Vec2, Vec2, Vec2], dst: readonly [Vec2, Vec2, Vec2]) =>
    paint(src, dst, growTriangle(dst, pad));
  const flat = FLAT_PX / scale;
  /** `p`, `o + a + b` noktasında mı? */
  const meets = (p: Vec2, o: Vec2, a: Vec2, b: Vec2) =>
    Math.abs(o.x + a.x + b.x - p.x) <= flat && Math.abs(o.y + a.y + b.y - p.y) <= flat;

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p00 = at(i, j);
      const p10 = at(i + 1, j);
      const p01 = at(i, j + 1);
      const p11 = at(i + 1, j + 1);
      if (!p00 || !p10 || !p01 || !p11) continue;
      // Bükülmeyen (paralelkenar kalan) hücreler, aynı dönüşümü paylaşan sağdakilerle birlikte
      // tek parça çizilir: ek yeri kalmaz ve çok daha hızlıdır.
      const u = { x: p10.x - p00.x, y: p10.y - p00.y };
      const v = { x: p01.x - p00.x, y: p01.y - p00.y };
      if (meets(p11, p00, u, v)) {
        let n = 1;
        for (; i + n < cols; n++) {
          const top = at(i + n + 1, j);
          const bottom = at(i + n + 1, j + 1);
          const along = { x: u.x * (n + 1), y: u.y * (n + 1) };
          if (!top || !bottom) break;
          if (!meets(top, p00, along, { x: 0, y: 0 }) || !meets(bottom, p00, along, v)) break;
        }
        const end = at(i + n, j) ?? p10;
        const long = { x: end.x - p00.x, y: end.y - p00.y };
        paint(
          [rest(i, j), rest(i + n, j), rest(i, j + 1)],
          [p00, end, p01],
          growQuad(p00, long, v, pad),
        );
        i += n - 1;
        continue;
      }
      triangle([rest(i, j), rest(i + 1, j), rest(i, j + 1)], [p00, p10, p01]);
      triangle([rest(i + 1, j), rest(i + 1, j + 1), rest(i, j + 1)], [p10, p11, p01]);
    }
  }
}
