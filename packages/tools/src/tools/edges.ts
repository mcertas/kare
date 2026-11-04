import { deleteEdge, toggleHiddenEdge } from "@kare/core";
import type { Tool } from "../tool";

/**
 * Hide Edge (Moho'daki gibi): bir çizgi parçasına tıkla, çizgisi görünmez olsun; dolgu kalır.
 * Gizli parçaya yeniden tıklamak çizgiyi geri getirir.
 */
export function createHideEdgeTool(): Tool {
  return {
    id: "hide-edge",
    label: "Hide Edge",
    shortcut: "h",
    cursor: "pointer",
    showsPoints: false,
    hint: "Click a line between two points to hide it; the fill stays. Click a hidden line again to show it. The line under the pointer is highlighted.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      const hit = layer && ctx.hitTest(e);
      if (!layer || hit?.kind !== "segment") return;
      ctx.execute(toggleHiddenEdge(ctx.doc(), layer.id, hit.contourId, hit.index));
    },
  };
}

/**
 * Delete Edge: bir çizgi parçasına tıkla, parça silinsin. Kapalı şekil o yerden açılır (dolgusu
 * gider), açık çizgi ikiye bölünür.
 */
export function createDeleteEdgeTool(): Tool {
  return {
    id: "delete-edge",
    label: "Delete Edge",
    shortcut: "d",
    cursor: "pointer",
    showsPoints: false,
    hint: "Click a line between two points to delete it. A closed shape opens there and loses its fill; an open line splits in two. To keep the fill and only hide the line, use Hide Edge (H).",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      const hit = layer && ctx.hitTest(e);
      if (!layer || hit?.kind !== "segment") return;
      ctx.execute(deleteEdge(ctx.doc(), layer.id, hit.contourId, hit.index));
      ctx.setSelection([]);
    },
  };
}
