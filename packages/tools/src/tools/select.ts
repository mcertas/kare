import type { Id } from "@kare/core";
import { rectContainsPoint, rectFromPoints, type Vec2 } from "@kare/geometry";
import { beginPointDrag, hitPointIds, type PointDrag } from "../points";
import type { Tool } from "../tool";
import { activeTextRect, beginTextDrag, hitText, type TextDrag } from "../text-drag";

type Mode =
  | {
      readonly kind: "drag";
      readonly drag: PointDrag | null;
      readonly start: Vec2;
      /** Fare kımıldamadan bırakılırsa seçim yalnızca bunlara iner. */
      readonly clickIds: readonly Id[];
    }
  | { readonly kind: "text"; readonly drag: TextDrag | null }
  | {
      readonly kind: "box";
      readonly start: Vec2;
      readonly current: Vec2;
      /** Shift ile başlanan kutu seçimde önceden seçili olanlar korunur. */
      readonly base: ReadonlySet<Id>;
    };

/** Bu kadar (ekran pikseli) kayan basış hâlâ tıklamadır. */
const CLICK_PX = 3;

/**
 * Nokta seçimi: tıkla, Shift+tıkla (ekle/çıkar), boş alanda sürükle (kutu seçim).
 * Seçili bir noktayı ya da çizgiyi sürüklemek seçimi taşır.
 */
export function createSelectTool(): Tool {
  let mode: Mode | null = null;

  return {
    id: "select",
    label: "Select",
    shortcut: "v",
    cursor: "default",
    hint: "Click: select a point. Click a fill: select the whole shape, also on another layer. Click a text or note: select it, drag to move it. Shift: add to/remove from selection. Drag on empty space: box select. Drag the selection: move it.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      const hit = layer ? ctx.hitTest(e) : null;
      // Nokta yoksa metne bakılır: metne tıklamak o metin katmanını seçer, sürüklemek taşır.
      if (!hit) {
        const textId = hitText(ctx, e);
        if (textId) {
          if (textId !== ctx.activeNode()?.id) ctx.setActiveLayer(textId);
          ctx.setSelection([]);
          mode = { kind: "text", drag: beginTextDrag(ctx, textId, e) };
          ctx.invalidate();
          return;
        }
      }
      if (!layer) {
        mode = { kind: "box", start: e.point, current: e.point, base: new Set() };
        return;
      }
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
        // Seçili gruptaki bir parçaya basmak grubu korur ki birlikte sürüklenebilsin.
        if (!ids.every((id) => selection.has(id))) ctx.setSelection(ids);
        mode = { kind: "drag", drag: beginPointDrag(ctx, e.point), start: e.point, clickIds: ids };
        return;
      }

      const base = e.shiftKey ? selection : new Set<Id>();
      if (!e.shiftKey) ctx.setSelection([]);
      mode = { kind: "box", start: e.point, current: e.point, base };
    },

    pointerMove(e, ctx) {
      if (mode?.kind === "drag") {
        mode.drag?.update(e.point, e);
      } else if (mode?.kind === "text") {
        mode.drag?.update(e);
      } else if (mode?.kind === "box") {
        mode = { ...mode, current: e.point };
        // Geçerli karedeki (canlandırılmış) konumlara göre seç.
        const layer = ctx.resolvedLayer();
        if (!layer) return;
        const rect = rectFromPoints(mode.start, mode.current);
        const next = new Set(mode.base);
        for (const shape of layer.shapes) {
          for (const contour of shape.contours) {
            for (const p of contour.points) if (rectContainsPoint(rect, p)) next.add(p.id);
          }
        }
        ctx.setSelection(next);
        ctx.invalidate();
      }
    },

    pointerUp(e, ctx) {
      const ended = mode;
      mode = null;
      if (ended?.kind === "box") {
        ctx.invalidate();
        // Boşa tıklama: altında başka katmanın çizimi varsa o katmana geçilir (sürükleme kutu seçer).
        const moved = Math.hypot(e.point.x - ended.start.x, e.point.y - ended.start.y);
        if (moved <= CLICK_PX * e.pixelSize && !e.shiftKey && ended.base.size === 0) {
          ctx.selectDrawingAt(e);
        }
      }
      if (ended?.kind === "drag" && e.point.x === ended.start.x && e.point.y === ended.start.y) {
        ctx.setSelection(ended.clickIds);
      }
    },

    overlay(ctx) {
      if (mode?.kind === "box") return { selectionRect: rectFromPoints(mode.start, mode.current) };
      // Seçili metnin çerçevesi.
      const text = activeTextRect(ctx);
      return text ? { selectionRect: text } : {};
    },

    deactivate() {
      mode = null;
    },
  };
}
