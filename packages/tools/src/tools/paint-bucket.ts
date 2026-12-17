import { fillArea, matrixScale, setShapeStyle } from "@kare/core";
import { invert, transformPoint } from "@kare/geometry";
import { fillLink, strokeLink, type Tool, type ToolContext, type ToolPointerEvent } from "../tool";

/**
 * Raster katmanda (v2.24) tıklanan pikselin alanını doldurur. Pikseller arayüzün raster
 * boyayıcısında hesaplanır; sonuç tek bir geri alma adımıdır.
 */
function fillRasterArea(e: ToolPointerEvent, ctx: ToolContext): boolean {
  const node = ctx.activeNode();
  if (node?.type !== "raster") return false;
  const m = ctx.resolvedNode(node.id)?.matrix;
  const inverse = m && invert(m);
  if (!m || !inverse) return true;
  if (e.altKey) {
    // Alt+tık (v2.25): pikselin rengi dolgu rengi olur (vektördeki renk alma gibi).
    const p = transformPoint(inverse, e.worldPoint);
    if (p.x >= 0 && p.y >= 0 && p.x < node.width && p.y < node.height) {
      ctx.pickRasterColor(node.id, p.x, p.y);
    }
    return true;
  }
  const { fill, stroke } = ctx.currentStyle();
  const color = fill ?? stroke;
  if (!color) {
    ctx.notify("Choose a fill color first.");
    return true;
  }
  const p = transformPoint(inverse, e.worldPoint);
  if (!(p.x >= 0 && p.y >= 0 && p.x < node.width && p.y < node.height)) {
    ctx.notify("Click inside the raster layer's area.");
    return true;
  }
  // Boşluk payı ekran pikseli; katman pikseline çevrilir.
  const gap = (ctx.fillGap() * e.worldPixelSize) / (matrixScale(m) || 1);
  void ctx.paintRaster(node.id, { kind: "fill", x: p.x, y: p.y, color, gap });
  return true;
}

/** Kapalı alanı dolgu rengiyle doldurur; dolgu kapalıysa çizgi rengiyle. */
function fillEmptyArea(e: ToolPointerEvent, ctx: ToolContext) {
  const layer = ctx.activeLayer();
  const resolved = ctx.resolvedLayer();
  if (!layer || !resolved || layer.text || layer.note) return;
  const current = ctx.currentStyle();
  const { fill, stroke } = current;
  const color = fill ?? stroke;
  if (!color) {
    ctx.notify("Choose a fill color first.");
    return;
  }
  // Renk paletteki bir örnektense (v2.26) yeni dolgu ona bağlı olur.
  const link = fill
    ? fillLink(current)
    : current.strokeSwatch
      ? { fillSwatch: current.strokeSwatch }
      : {};
  // Duvarlar bu karede görünen şekillerdir (kemikle, aksiyonla taşınmış).
  const command = fillArea(
    ctx.doc(),
    layer.id,
    e.point,
    color,
    { cellSize: e.pixelSize, gap: ctx.fillGap() * e.pixelSize },
    resolved.shapes,
    link,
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
 * çizgilerdeki küçük boşluklar `fillGap` payıyla kapatılır. Raster katmanda (v2.24) tıklanan
 * pikselin alanı doldurulur.
 */
export function createPaintBucketTool(): Tool {
  return {
    id: "paint-bucket",
    label: "Paint Bucket",
    shortcut: "b",
    cursor: "copy",
    hint: "Click inside a shape: apply the fill color. Click an empty area enclosed by lines: fill it with a new shape (small gaps in the lines are closed). Click a line or hold Shift: apply the stroke color. Alt+click: pick up the shape's colors. On a raster layer: fill the clicked area's pixels (Alt+click picks up the pixel's color).",

    pointerDown(e, ctx) {
      if (fillRasterArea(e, ctx)) return;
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
          ? { fill: current.fill, ...fillLink(current) }
          : {
              stroke: current.stroke,
              strokeWidth: current.strokeWidth,
              ...strokeLink(current),
            };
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
