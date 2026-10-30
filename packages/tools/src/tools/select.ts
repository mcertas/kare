import type { Id } from "@kare/core";
import { rectContainsPoint, rectFromPoints, type Vec2 } from "@kare/geometry";
import { beginPointDrag, hitPointIds, type PointDrag } from "../points";
import type { Tool } from "../tool";

type Mode =
  | { readonly kind: "drag"; readonly drag: PointDrag | null }
  | {
      readonly kind: "box";
      readonly start: Vec2;
      readonly current: Vec2;
      /** Shift ile başlanan kutu seçimde önceden seçili olanlar korunur. */
      readonly base: ReadonlySet<Id>;
    };

/**
 * Nokta seçimi: tıkla, Shift+tıkla (ekle/çıkar), boş alanda sürükle (kutu seçim).
 * Seçili bir noktayı ya da çizgiyi sürüklemek seçimi taşır.
 */
export function createSelectTool(): Tool {
  let mode: Mode | null = null;

  return {
    id: "select",
    label: "Seç",
    shortcut: "v",
    cursor: "default",
    hint: "Tıkla: nokta seç. Shift: seçime ekle/çıkar. Boş alanda sürükle: kutu seçim. Seçimi sürükle: taşı.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const hit = ctx.hitTest(e);
      const selection = ctx.selection();

      if (hit) {
        const ids = hitPointIds(layer, hit);
        if (e.shiftKey) {
          const next = new Set(selection);
          const allSelected = ids.every((id) => next.has(id));
          for (const id of ids) {
            if (allSelected) next.delete(id);
            else next.add(id);
          }
          ctx.setSelection(next);
          mode = null;
          return;
        }
        if (!ids.every((id) => selection.has(id))) ctx.setSelection(ids);
        mode = { kind: "drag", drag: beginPointDrag(ctx, e.point) };
        return;
      }

      const base = e.shiftKey ? selection : new Set<Id>();
      if (!e.shiftKey) ctx.setSelection([]);
      mode = { kind: "box", start: e.point, current: e.point, base };
    },

    pointerMove(e, ctx) {
      if (mode?.kind === "drag") {
        mode.drag?.update(e.point);
      } else if (mode?.kind === "box") {
        mode = { ...mode, current: e.point };
        const layer = ctx.activeLayer();
        if (!layer) return;
        const rect = rectFromPoints(mode.start, mode.current);
        const next = new Set(mode.base);
        for (const shape of layer.shapes) {
          for (const p of shape.points) if (rectContainsPoint(rect, p)) next.add(p.id);
        }
        ctx.setSelection(next);
        ctx.invalidate();
      }
    },

    pointerUp(_e, ctx) {
      const wasBox = mode?.kind === "box";
      mode = null;
      if (wasBox) ctx.invalidate();
    },

    overlay() {
      return mode?.kind === "box"
        ? { selectionRect: rectFromPoints(mode.start, mode.current) }
        : {};
    },

    deactivate() {
      mode = null;
    },
  };
}
