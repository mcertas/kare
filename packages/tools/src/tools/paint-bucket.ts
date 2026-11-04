import { setShapeStyle } from "@kare/core";
import type { Tool } from "../tool";

/**
 * Şekilleri geçerli renklerle boyar. Kapalı şeklin içine tıklamak dolguyu, çizgisine
 * tıklamak (veya Shift) çizgi rengini ve kalınlığını uygular. Alt+tıklama renk alır.
 */
export function createPaintBucketTool(): Tool {
  return {
    id: "paint-bucket",
    label: "Paint Bucket",
    shortcut: "b",
    cursor: "copy",
    hint: "Click inside a shape: apply the fill color. Click a line or hold Shift: apply the stroke color. Alt+click: pick up the shape's colors.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const hit = ctx.hitTest(e, { includeUnfilled: true });
      if (!hit) return;
      const shape = layer.shapes.find((s) => s.id === hit.shapeId);
      if (!shape) return;

      if (e.altKey) {
        // Canlanan renkler bu karedeki halleriyle alınır.
        const shown = ctx.resolvedLayer()?.shapes.find((s) => s.id === shape.id) ?? shape;
        const { fill, stroke, strokeWidth } = shown.style;
        ctx.setCurrentStyle({ fill, stroke, strokeWidth });
        return;
      }

      const current = ctx.currentStyle();
      const patch =
        hit.kind === "fill" && !e.shiftKey
          ? { fill: current.fill }
          : { stroke: current.stroke, strokeWidth: current.strokeWidth };
      ctx.execute(
        setShapeStyle(
          ctx.doc(),
          layer.id,
          new Set([shape.id]),
          patch,
          ctx.styleFrame(),
          ctx.interpolation(),
        ),
      );
    },
  };
}
