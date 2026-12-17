import { addShape, createPoint, createShape, DEFAULT_STYLE, type PathPoint } from "@kare/core";
import { distance, polylineLength, simplifyPolyline, type Vec2 } from "@kare/geometry";
import {
  createStabilizer,
  fillLink,
  MAX_SMOOTHING_PX,
  penWidth,
  strokeLink,
  type Tool,
} from "../tool";

/** Fare yolundan alınan noktalar arası en az uzaklık, ekran pikseli. */
const SAMPLE_SPACING_PX = 1.5;
/** Sadeleştirmede izin verilen sapma, ekran pikseli: büyüdükçe daha az nokta, daha yumuşak. */
const SIMPLIFY_TOLERANCE_PX = 2.5;
/** Bu kadar kısa çizimler (yanlışlıkla tıklama) şekil oluşturmaz. */
const MIN_LENGTH_PX = 4;
/** Bitiş başlangıca bu kadar yakınsa şekil kapatılır ve boyanır. */
const CLOSE_DISTANCE_PX = 12;
/** Basınç ve yatıklık titremesini yumuşatmak için kayan ortalamanın yarı genişliği (örnek). */
const PRESSURE_SMOOTHING = 3;
/** Köşe arama penceresi: noktanın bu kadar öncesine ve sonrasına bakılır, ekran pikseli. */
const CORNER_WINDOW_PX = 8;
/** Elin yolu bir noktada bundan fazla dönüyorsa nokta keskin köşe olur (derece). */
const CORNER_ANGLE = 70;
/**
 * Uç kancası (v2.24): kalem konarken ya da kalkarken çizginin ucunda oluşan küçük kıvrım. Uçtan
 * en çok bu kadar (ekran pikseli) içeride, bu açıdan sert bir dönüş varsa uç oradan kesilir.
 */
const HOOK_MAX_PX = 6;
const HOOK_TURN = 60;

interface Sample extends Vec2 {
  readonly pressure?: number;
  /** Kalemin yatıklığı (v2.9). */
  readonly tilt?: number;
}

/** Komşu örneklerin ortalaması (yalnızca değeri olanlar). */
function averageAround(
  path: readonly Sample[],
  i: number,
  key: "pressure" | "tilt",
): number | undefined {
  if (path[i]?.[key] === undefined) return undefined;
  let sum = 0;
  let count = 0;
  for (let k = i - PRESSURE_SMOOTHING; k <= i + PRESSURE_SMOOTHING; k++) {
    const v = path[k]?.[key];
    if (v === undefined) continue;
    sum += v;
    count++;
  }
  return sum / count;
}

/** Basınç ve yatıklığı komşu örneklerin ortalamasıyla yumuşatır. */
function smoothPressure(path: readonly Sample[]): Sample[] {
  return path.map((s, i) => {
    const pressure = averageAround(path, i, "pressure");
    const tilt = averageAround(path, i, "tilt");
    return {
      x: s.x,
      y: s.y,
      ...(pressure === undefined ? {} : { pressure }),
      ...(tilt === undefined ? {} : { tilt }),
    };
  });
}

/** `path` üzerinde `from` örneğinden `distance` kadar ileride (`step` 1) ya da geride (-1) nokta. */
function alongPath(path: readonly Vec2[], from: number, distanceAlong: number, step: 1 | -1): Vec2 {
  let travelled = 0;
  let i = from;
  for (;;) {
    const current = path[i];
    const next = path[i + step];
    if (!current || !next) return current ?? path[from] ?? { x: 0, y: 0 };
    travelled += distance(current, next);
    if (travelled >= distanceAlong) return next;
    i += step;
  }
}

/**
 * Elin yolunun `index` örneğinde ne kadar döndüğü (derece, 0–180): noktaya gelen ve noktadan
 * çıkan yönler, `window` uzunluğundaki parçalardan ölçülür (titreme ve yumuşak eğriler köşe
 * sayılmasın diye kısa ama tek örnekten uzun).
 */
export function turnAt(path: readonly Vec2[], index: number, window: number): number {
  const p = path[index];
  if (!p) return 0;
  const before = alongPath(path, index, window, -1);
  const after = alongPath(path, index, window, 1);
  const a = Math.atan2(p.y - before.y, p.x - before.x);
  const b = Math.atan2(after.y - p.y, after.x - p.x);
  if (before === p || after === p) return 0;
  let turn = Math.abs(b - a);
  if (turn > Math.PI) turn = 2 * Math.PI - turn;
  return (turn * 180) / Math.PI;
}

/**
 * Çizginin iki ucundaki küçük kancaları keser (v2.24): uçtan `HOOK_MAX_PX` içinde elin yolu
 * `HOOK_TURN` dereceden fazla dönüyorsa, dönüşten sonrası atılır. Kısa çizgilere dokunulmaz
 * (kancası çizginin kendisinden büyük olur).
 */
export function trimHooks<T extends Vec2>(path: readonly T[], pixelSize: number): T[] {
  const max = HOOK_MAX_PX * pixelSize;
  if (path.length < 4 || polylineLength(path) < max * 5) return [...path];
  /** Sondaki kancanın başladığı örnek; kanca yoksa son örnek. */
  const hookStart = (p: readonly T[]): number => {
    let tail = 0;
    let best = p.length - 1;
    let bestTurn = HOOK_TURN;
    for (let i = p.length - 2; i > 0; i--) {
      tail += distance(p[i] as T, p[i + 1] as T);
      if (tail > max) break;
      const turn = turnAt(p, i, max);
      if (turn > bestTurn) {
        bestTurn = turn;
        best = i;
      }
    }
    return best;
  };
  const end = hookStart(path);
  const trimmed = path.slice(0, end + 1);
  const reversed = [...trimmed].reverse();
  const start = hookStart(reversed);
  return reversed.slice(0, start + 1).reverse();
}

/**
 * Serbest çizim. Sürüklerken fare yolu kaydedilir; bırakınca gereksiz noktalar ayıklanır
 * ve kalan noktalar otomatik yumuşak kollu bir eğri olur. Bitiş başlangıca yakınsa şekil
 * kapanır ve geçerli dolgu rengiyle boyanır. Her çizim tek undo adımıdır. Kalem (tablet)
 * basıncı ve yatıklığı (v2.9) noktalara çizgi kalınlığı olarak yazılır. Önizleme tarayıcının
 * tahmin ettiği sonraki konumlara kadar uzanır (gecikme daha az hissedilir); kayda girmez.
 */
const sample = (e: { point: Vec2; pressure?: number; tilt?: number }): Sample => ({
  x: e.point.x,
  y: e.point.y,
  ...(e.pressure === undefined ? {} : { pressure: e.pressure }),
  ...(e.tilt === undefined ? {} : { tilt: e.tilt }),
});

export function createPencilTool(): Tool {
  let path: Sample[] | null = null;
  let pixelSize = 1;
  /** Son olaydaki tahmin edilen konumlar, katman koordinatında (yalnızca önizleme). */
  let predicted: readonly Vec2[] = [];
  /** Çizgi dengeleyici (v2.9): Smoothing açıksa çizgi imleci ip gibi geriden izler. */
  let stabilizer = createStabilizer(0);

  return {
    id: "pencil",
    label: "Pencil",
    shortcut: "p",
    cursor: "crosshair",
    perspectiveSnap: true,
    hint: "Drag to draw freehand; on release it becomes a smooth curve. Return to where you started to close and fill the shape. Esc: cancel drawing.",

    pointerDown(e, ctx) {
      if (!ctx.activeLayer()) return;
      stabilizer = createStabilizer(ctx.pen().smoothing * MAX_SMOOTHING_PX * e.pixelSize);
      path = [stabilizer.push(sample(e)) ?? sample(e)];
      predicted = [];
      pixelSize = e.pixelSize;
      ctx.setSelection([]);
    },

    pointerMove(e, ctx) {
      if (!path) return;
      // Dengeleyici açıkken çizgi imlecin gerisinde kalır; tahmin önizlemesi anlamsızlaşır.
      const smoothing = ctx.pen().smoothing > 0;
      predicted = smoothing ? [] : (e.predicted ?? []);
      ctx.invalidate();
      const next = stabilizer.push(sample(e));
      if (!next) return;
      const last = path.at(-1);
      if (last && distance(last, next) < SAMPLE_SPACING_PX * e.pixelSize) return;
      path.push(next);
    },

    pointerUp(e, ctx) {
      const drawn = path;
      path = null;
      predicted = [];
      ctx.invalidate();
      const layer = ctx.activeLayer();
      if (!drawn || !layer) return;
      drawn.push(stabilizer.finish(sample(e)));
      if (polylineLength(drawn) < MIN_LENGTH_PX * pixelSize) return;

      // Uç kancaları (v2.24): kalem konarken ve kalkarken oluşan küçük kıvrımlar atılır.
      const smoothed = smoothPressure(trimHooks(drawn, pixelSize));
      let points = simplifyPolyline(smoothed, SIMPLIFY_TOLERANCE_PX * pixelSize);
      // Keskin köşeler (v2.23): elin yolu bir noktada sert dönüyorsa o nokta köşe olur; yoksa
      // otomatik kollar köşeyi yuvarlayıp taşırıyordu (V, Z gibi çizimlerde 25–30 piksel).
      const indexOf = new Map(smoothed.map((sample, i) => [sample, i]));
      const corners = new Set(
        points.filter((point, k) => {
          const i = indexOf.get(point);
          return (
            k > 0 &&
            k < points.length - 1 &&
            i !== undefined &&
            turnAt(smoothed, i, CORNER_WINDOW_PX * pixelSize) > CORNER_ANGLE
          );
        }),
      );
      const first = points[0];
      const last = points.at(-1);
      const closed =
        points.length >= 4 &&
        !!first &&
        !!last &&
        distance(first, last) <= CLOSE_DISTANCE_PX * pixelSize;
      // Kapalı şekilde son nokta ilk noktanın tekrarıdır; birleştir.
      if (closed) points = points.slice(0, -1);
      if (points.length < 2) return;

      const pathPoints: PathPoint[] = points.map((p) => {
        const width = penWidth(p.pressure, p.tilt);
        return {
          ...createPoint(p.x, p.y),
          mode: corners.has(p) ? "corner" : "auto",
          ...(width === undefined ? {} : { width }),
        };
      });
      const current = ctx.currentStyle();
      const { fill, stroke, strokeWidth, brush } = current;
      const shape = createShape(
        pathPoints,
        {
          // Çizgisiz açık şekil görünmez olurdu; varsayılan çizgiyi kullan.
          stroke: stroke ?? (closed ? null : DEFAULT_STYLE.stroke),
          strokeWidth,
          fill: closed ? fill : null,
          ...(brush ? { brush } : {}),
          ...(closed ? fillLink(current) : {}),
          ...(stroke ? strokeLink(current) : {}),
        },
        closed,
      );
      ctx.execute(addShape(ctx.doc(), layer.id, shape));
    },

    pointerLeave(ctx) {
      // Pencere dışına çıkınca çizim sürer (işaretçi yakalanmıştır); yalnızca yeniden çiz.
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key !== "Escape" || !path) return false;
      path = null;
      ctx.invalidate();
      return true;
    },

    overlay() {
      return path ? { previewPolyline: predicted.length > 0 ? [...path, ...predicted] : path } : {};
    },

    deactivate() {
      path = null;
      predicted = [];
    },
  };
}
