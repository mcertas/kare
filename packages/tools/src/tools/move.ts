import { beginPointDrag, hitPointIds, type PointDrag } from "../points";
import type { Tool } from "../tool";

/** Tuvalin herhangi bir yerinden sürükleyerek seçili noktaları taşır. */
export function createMoveTool(): Tool {
  let drag: PointDrag | null = null;

  return {
    id: "move",
    label: "Move",
    shortcut: "t",
    cursor: "move",
    hint: "Drag anywhere: move the selected points. With no selection, the clicked point or shape is moved. Arrow keys: 1 unit, 10 with Shift.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (layer && ctx.selection().size === 0) {
        const hit = ctx.hitTest(e);
        if (hit) ctx.setSelection(hitPointIds(layer, hit));
      }
      drag = beginPointDrag(ctx, e.point);
    },

    pointerMove(e) {
      drag?.update(e.point, e);
    },

    pointerUp() {
      drag = null;
    },

    deactivate() {
      drag = null;
    },
  };
}
