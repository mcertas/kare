import {
  addShape,
  createId,
  createPoint,
  createShape,
  DEFAULT_STYLE,
  insertPoint,
  setContourClosed,
  setShapeStyle,
  splitSegment,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import { beginPointDrag, drawingEnd, type PointDrag } from "../points";
import { fillLink, strokeLink, type Tool } from "../tool";

/**
 * Tıklanan yere nokta ekler. Seçili nokta açık bir konturun ucundaysa yeni nokta ona bağlanır;
 * böylece art arda tıklayarak çizgi çizilir. Basılı tutup sürüklemek yeni noktayı taşır ve
 * ekleme ile taşıma tek undo adımı olur. Şekil kapanınca geçerli dolgu rengiyle boyanır.
 */
export function createAddPointTool(): Tool {
  let drag: PointDrag | null = null;
  let hover: Vec2 | null = null;

  return {
    id: "add-point",
    label: "Add Point",
    shortcut: "a",
    cursor: "crosshair",
    hint: "Click: add a point and connect it to the previous one. Click a line: insert a point. Click the first point: close and fill the shape. Esc: finish drawing.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const transaction = ctx.beginTransaction();
      const hit = ctx.hitTest(e);
      const end = drawingEnd(layer, ctx.selection());

      if (hit?.kind === "point") {
        if (end && hit.pointId === end.other.id && end.contour.points.length >= 3) {
          ctx.execute(setContourClosed(ctx.doc(), layer.id, end.contour.id, true), transaction);
          const current = ctx.currentStyle();
          const fill = current.fill;
          if (end.shape.style.fill === null && fill !== null) {
            const ids = new Set([end.shape.id]);
            ctx.execute(
              setShapeStyle(ctx.doc(), layer.id, ids, { fill, ...fillLink(current) }),
              transaction,
            );
          }
          ctx.setSelection([]);
          return;
        }
        // Var olan noktaya tıklamak onu seçer; çizime oradan devam edilebilir.
        ctx.setSelection([hit.pointId]);
        drag = beginPointDrag(ctx, e.point, transaction);
        return;
      }

      const pointId = createId("pt");
      const doc = ctx.doc();
      if (hit?.kind === "segment") {
        ctx.execute(
          splitSegment(doc, layer.id, hit.contourId, hit.index, hit.t, pointId),
          transaction,
        );
      } else if (end) {
        const index = end.end === "end" ? end.contour.points.length : 0;
        const at = ctx.snap(e.point, e);
        const point = createPoint(at.x, at.y, pointId);
        ctx.execute(insertPoint(doc, layer.id, end.contour.id, index, point), transaction);
      } else {
        const current = ctx.currentStyle();
        const { stroke, strokeWidth, brush } = current;
        // Çizgisiz yeni şekil görünmez olurdu; açık şekil için varsayılan çizgiyi kullan.
        const style = {
          stroke: stroke ?? DEFAULT_STYLE.stroke,
          strokeWidth,
          ...(brush ? { brush } : {}),
          ...(stroke ? strokeLink(current) : {}),
        };
        const at = ctx.snap(e.point, e);
        const shape = createShape([createPoint(at.x, at.y, pointId)], style);
        ctx.execute(addShape(doc, layer.id, shape), transaction);
      }

      ctx.setSelection([pointId]);
      drag = beginPointDrag(ctx, e.point, transaction);
    },

    pointerMove(e, ctx) {
      if (drag) {
        drag.update(e.point, e);
        return;
      }
      hover = e.point;
      ctx.invalidate();
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      hover = null;
      ctx.invalidate();
    },

    overlay(ctx) {
      // Önizleme, ucun geçerli karedeki (canlandırılmış) konumundan başlar.
      const layer = ctx.resolvedLayer();
      if (drag || !hover || !layer) return {};
      const end = drawingEnd(layer, ctx.selection());
      return end ? { previewLine: { a: end.from, b: hover } } : {};
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
