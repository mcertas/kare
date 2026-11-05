import { beginPointDrag, hitPointIds, type PointDrag } from "../points";
import type { Tool } from "../tool";
import { activeTextRect, beginTextDrag, hitText, type TextDrag } from "../text-drag";

/** Tuvalin herhangi bir yerinden sürükleyerek seçili noktaları taşır. */
export function createMoveTool(): Tool {
  let drag: PointDrag | null = null;
  let textDrag: TextDrag | null = null;

  return {
    id: "move",
    label: "Move",
    shortcut: "t",
    cursor: "move",
    hint: "Drag anywhere: move the selected points. With no selection, the clicked point, shape, text or note is moved (on a text or note layer, drag anywhere). Arrow keys: 1 unit, 10 with Shift.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (layer && ctx.selection().size === 0) {
        const hit = ctx.hitTest(e);
        if (hit) ctx.setSelection(hitPointIds(layer, hit));
      }
      // Seçili nokta yoksa: tıklanan metin, yoksa etkin metin katmanı bütün olarak taşınır.
      if (ctx.selection().size === 0) {
        const active = ctx.activeNode();
        const activeText =
          active?.type === "vector" && (active.text || active.note) ? active.id : null;
        const textId = hitText(ctx, e) ?? activeText;
        if (textId) {
          if (textId !== active?.id) ctx.setActiveLayer(textId);
          textDrag = beginTextDrag(ctx, textId, e);
          return;
        }
      }
      drag = beginPointDrag(ctx, e.point);
    },

    pointerMove(e) {
      if (textDrag) textDrag.update(e);
      else drag?.update(e.point, e);
    },

    pointerUp() {
      drag = null;
      textDrag = null;
    },

    overlay(ctx) {
      const text = activeTextRect(ctx);
      return text ? { selectionRect: text } : {};
    },

    deactivate() {
      drag = null;
      textDrag = null;
    },
  };
}
