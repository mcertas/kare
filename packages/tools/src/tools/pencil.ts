import { addShape, createPoint, createShape, DEFAULT_STYLE, type PathPoint } from "@kare/core";
import { distance, polylineLength, simplifyPolyline, type Vec2 } from "@kare/geometry";
import type { Tool } from "../tool";

/** Fare yolundan alınan noktalar arası en az uzaklık, ekran pikseli. */
const SAMPLE_SPACING_PX = 1.5;
/** Sadeleştirmede izin verilen sapma, ekran pikseli: büyüdükçe daha az nokta, daha yumuşak. */
const SIMPLIFY_TOLERANCE_PX = 2.5;
/** Bu kadar kısa çizimler (yanlışlıkla tıklama) şekil oluşturmaz. */
const MIN_LENGTH_PX = 4;
/** Bitiş başlangıca bu kadar yakınsa şekil kapatılır ve boyanır. */
const CLOSE_DISTANCE_PX = 12;

/**
 * Serbest çizim. Sürüklerken fare yolu kaydedilir; bırakınca gereksiz noktalar ayıklanır
 * ve kalan noktalar otomatik yumuşak kollu bir eğri olur. Bitiş başlangıca yakınsa şekil
 * kapanır ve geçerli dolgu rengiyle boyanır. Her çizim tek undo adımıdır.
 */
export function createPencilTool(): Tool {
  let path: Vec2[] | null = null;
  let pixelSize = 1;

  return {
    id: "pencil",
    label: "Pencil",
    shortcut: "p",
    cursor: "crosshair",
    hint: "Drag to draw freehand; on release it becomes a smooth curve. Return to where you started to close and fill the shape. Esc: cancel drawing.",

    pointerDown(e, ctx) {
      if (!ctx.activeLayer()) return;
      path = [e.point];
      pixelSize = e.pixelSize;
      ctx.setSelection([]);
    },

    pointerMove(e, ctx) {
      if (!path) return;
      const last = path.at(-1);
      if (last && distance(last, e.point) < SAMPLE_SPACING_PX * e.pixelSize) return;
      path.push(e.point);
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      const drawn = path;
      path = null;
      ctx.invalidate();
      const layer = ctx.activeLayer();
      if (!drawn || !layer) return;
      drawn.push(e.point);
      if (polylineLength(drawn) < MIN_LENGTH_PX * pixelSize) return;

      let points = simplifyPolyline(drawn, SIMPLIFY_TOLERANCE_PX * pixelSize);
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

      const pathPoints: PathPoint[] = points.map((p) => ({
        ...createPoint(p.x, p.y),
        mode: "auto",
      }));
      const { fill, stroke, strokeWidth, brush } = ctx.currentStyle();
      const shape = createShape(
        pathPoints,
        {
          // Çizgisiz açık şekil görünmez olurdu; varsayılan çizgiyi kullan.
          stroke: stroke ?? (closed ? null : DEFAULT_STYLE.stroke),
          strokeWidth,
          fill: closed ? fill : null,
          ...(brush ? { brush } : {}),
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
      return path ? { previewPolyline: path } : {};
    },

    deactivate() {
      path = null;
    },
  };
}
