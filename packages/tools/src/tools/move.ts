import { beginPointDrag, hitPointIds, type PointDrag } from "../points";
import type { Tool } from "../tool";

/** Tuvalin herhangi bir yerinden sürükleyerek seçili noktaları taşır. */
export function createMoveTool(): Tool {
  let drag: PointDrag | null = null;

  return {
    id: "move",
    label: "Taşı",
    shortcut: "t",
    cursor: "move",
    hint: "Herhangi bir yerden sürükle: seçili noktaları taşı. Seçim yoksa tıklanan nokta ya da şekil taşınır. Ok tuşları: 1 birim, Shift ile 10.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (layer && ctx.selection().size === 0) {
        const hit = ctx.hitTest(e);
        if (hit) ctx.setSelection(hitPointIds(layer, hit));
      }
      drag = beginPointDrag(ctx, e.point);
    },

    pointerMove(e) {
      drag?.update(e.point);
    },

    pointerUp() {
      drag = null;
    },

    deactivate() {
      drag = null;
    },
  };
}
