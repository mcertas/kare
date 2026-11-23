import type { Id } from "@kare/core";
import { distance, pointInPolygons, type Vec2 } from "@kare/geometry";
import { hitBone } from "../bones";
import type { Tool } from "../tool";

// Lasso (v2.2): serbest çizgiyle nokta seçimi (Moho'daki gibi). Shift seçime ekler, Alt seçimden
// çıkarır. Kemik katmanının içindeki çizimde Ctrl+tıklama kemiği seçer; seçenek çubuğundaki
// Bind düğmesi seçili noktaları o kemiğe bağlar.

/** Örnekler arası en az uzaklık, ekran pikseli. */
const SAMPLE_SPACING_PX = 2;

interface Lasso {
  readonly path: Vec2[];
  readonly base: ReadonlySet<Id>;
  readonly mode: "replace" | "add" | "subtract";
  spacing: number;
}

export function createLassoTool(): Tool {
  let lasso: Lasso | null = null;

  return {
    id: "lasso",
    label: "Lasso",
    shortcut: "3",
    cursor: "crosshair",
    hint: "Drag around points to select them. Shift: add to the selection, Alt: remove from it. On a drawing inside a bone layer, Ctrl+click a bone to pick it, then click Bind in the options bar.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      // Kemik seçimi: çizim bir iskeletin içindeyse Ctrl+tıklama kemiği seçer.
      if (e.modKey) {
        const rig = ctx.resolvedRig();
        const hit = rig && hitBone(ctx, e, rig);
        if (hit) ctx.setSelectedBone(hit.boneId);
        return;
      }
      const mode = e.altKey ? "subtract" : e.shiftKey ? "add" : "replace";
      lasso = {
        path: [e.point],
        base: mode === "replace" ? new Set() : new Set(ctx.selection()),
        mode,
        spacing: SAMPLE_SPACING_PX * e.pixelSize,
      };
      if (mode === "replace") ctx.setSelection([]);
      ctx.invalidate();
    },

    pointerMove(e, ctx) {
      if (!lasso) return;
      const last = lasso.path.at(-1);
      if (!last || distance(last, e.point) >= lasso.spacing) lasso.path.push(e.point);
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      const ended = lasso;
      lasso = null;
      ctx.invalidate();
      if (!ended) return;
      ended.path.push(e.point);
      // Geçerli karedeki (görünen) konumlara göre seçilir.
      const layer = ctx.resolvedLayer();
      if (!layer || ended.path.length < 3) return;
      const inside = new Set<Id>();
      for (const shape of layer.shapes) {
        for (const contour of shape.contours) {
          for (const p of contour.points) {
            if (pointInPolygons([ended.path], p, "nonzero")) inside.add(p.id);
          }
        }
      }
      const next = new Set(ended.base);
      for (const id of inside) {
        if (ended.mode === "subtract") next.delete(id);
        else next.add(id);
      }
      ctx.setSelection(next);
    },

    keyDown(e, ctx) {
      if (e.key !== "Escape" || !lasso) return false;
      lasso = null;
      ctx.invalidate();
      return true;
    },

    overlay() {
      // Çizilen çizgi, başlangıca kapanarak.
      if (!lasso || lasso.path.length < 2) return {};
      const first = lasso.path[0] as Vec2;
      return { previewPolyline: [...lasso.path, first] };
    },

    deactivate() {
      lasso = null;
    },
  };
}
