import { fillArea, setShapeStyle } from "@kare/core";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Kapalı alanı dolgu rengiyle doldurur; dolgu kapalıysa çizgi rengiyle. */
function fillEmptyArea(e: ToolPointerEvent, ctx: ToolContext) {
  const layer = ctx.activeLayer();
  const resolved = ctx.resolvedLayer();
  if (!layer || !resolved || layer.text || layer.note) return;
  const { fill, stroke } = ctx.currentStyle();
  const color = fill ?? stroke;
  if (!color) {
    ctx.notify("Choose a fill color first.");
    return;
  }
  // Duvarlar bu karede görünen şekillerdir (kemikle, aksiyonla taşınmış).
  const command = fillArea(
    ctx.doc(),
    layer.id,
    e.point,
    color,
    { cellSize: e.pixelSize, gap: ctx.fillGap() * e.pixelSize },
    resolved.shapes,
  );
  if (!command) {
    ctx.notify("No closed area here. Close the gap in the lines or choose a larger gap size.");
    return;
  }
  ctx.execute(command);
}

/**
 * Şekilleri geçerli renklerle boyar. Kapalı şeklin içine tıklamak dolguyu, çizgisine
 * tıklamak (veya Shift) çizgi rengini ve kalınlığını uygular. Alt+tıklama renk alır.
 * Boş bir yere tıklamak (v1.14) çizgilerle çevrili alanı yeni bir dolgu şekliyle doldurur;
 * çizgilerdeki küçük boşluklar `fillGap` payıyla kapatılır.
 */
export function createPaintBucketTool(): Tool {
  return {
    id: "paint-bucket",
    label: "Paint Bucket",
    shortcut: "b",
    cursor: "copy",
    hint: "Click inside a shape: apply the fill color. Click an empty area enclosed by lines: fill it with a new shape (small gaps in the lines are closed). Click a line or hold Shift: apply the stroke color. Alt+click: pick up the shape's colors.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const hit = ctx.hitTest(e, { includeUnfilled: true });
      if (!hit) {
        if (!e.altKey) fillEmptyArea(e, ctx);
        return;
      }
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
