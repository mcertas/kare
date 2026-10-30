import { addShape, createId, insertPoint, setShapeClosed, type PathPoint } from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import { beginPointDrag, drawingEnd, type PointDrag } from "../points";
import type { Tool } from "../tool";

/**
 * Tıklanan yere nokta ekler. Seçili nokta açık bir şeklin ucundaysa yeni nokta ona bağlanır;
 * böylece art arda tıklayarak çizgi çizilir. Basılı tutup sürüklemek yeni noktayı taşır ve
 * ekleme ile taşıma tek undo adımı olur.
 */
export function createAddPointTool(): Tool {
  let drag: PointDrag | null = null;
  let hover: Vec2 | null = null;

  return {
    id: "add-point",
    label: "Nokta ekle",
    shortcut: "a",
    cursor: "crosshair",
    hint: "Tıkla: nokta ekle ve öncekine bağla. Çizgiye tıkla: araya nokta ekle. İlk noktaya tıkla: şekli kapat. Esc: çizimi bitir.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const transaction = ctx.beginTransaction();
      const hit = ctx.hitTest(e);
      const end = drawingEnd(layer, ctx.selection());

      if (hit?.kind === "point") {
        if (end && hit.pointId === end.other.id && end.shape.points.length >= 3) {
          ctx.execute(setShapeClosed(ctx.doc(), layer.id, end.shape.id, true), transaction);
          ctx.setSelection([]);
          return;
        }
        // Var olan noktaya tıklamak onu seçer; çizime oradan devam edilebilir.
        ctx.setSelection([hit.pointId]);
        drag = beginPointDrag(ctx, e.point, transaction);
        return;
      }

      const at = hit?.kind === "segment" ? hit.point : e.point;
      const point: PathPoint = { id: createId("pt"), x: at.x, y: at.y };
      const doc = ctx.doc();

      if (hit?.kind === "segment") {
        ctx.execute(insertPoint(doc, layer.id, hit.shapeId, hit.index + 1, point), transaction);
      } else if (end) {
        const index = end.end === "end" ? end.shape.points.length : 0;
        ctx.execute(insertPoint(doc, layer.id, end.shape.id, index, point), transaction);
      } else {
        const shape = { id: createId("shp"), points: [point], closed: false };
        ctx.execute(addShape(doc, layer.id, shape), transaction);
      }

      ctx.setSelection([point.id]);
      drag = beginPointDrag(ctx, e.point, transaction);
    },

    pointerMove(e, ctx) {
      if (drag) {
        drag.update(e.point);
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
      const layer = ctx.activeLayer();
      if (drag || !hover || !layer) return {};
      const end = drawingEnd(layer, ctx.selection());
      // v0.2'de katman dönüşümü yok: doküman koordinatı dünya koordinatıdır.
      return end ? { previewLine: { a: end.from, b: hover } } : {};
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
