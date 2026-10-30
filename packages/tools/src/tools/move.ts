import { beginPointDrag, type PointDrag } from "../points";
import type { Tool } from "../tool";

/** Tuvalin herhangi bir yerinden sürükleyerek seçili noktaları taşır. */
export function createMoveTool(): Tool {
  let drag: PointDrag | null = null;

  return {
    id: "move",
    label: "Taşı",
    shortcut: "t",
    cursor: "move",
    hint: "Herhangi bir yerden sürükle: seçili noktaları taşı. Seçim yoksa tıklanan nokta taşınır. Ok tuşları: 1 birim, Shift ile 10.",

    pointerDown(e, ctx) {
      if (ctx.selection().size === 0) {
        const hit = ctx.hitTest(e);
        if (hit?.kind === "point") ctx.setSelection([hit.pointId]);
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
