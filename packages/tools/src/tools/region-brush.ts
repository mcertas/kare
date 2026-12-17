import { blobPaint, createPoint, eraseRegion, strokeOutline, type Contour } from "@kare/core";
import { distance, transformPoint, type Vec2 } from "@kare/geometry";
import type { Tool, ToolContext } from "../tool";

const SAMPLE_SPACING_PX = 1.5;
/** Örnekleme ve sadeleştirme payı, ekran pikseli. */
const STEP_PX = 1.5;
const TOLERANCE_PX = 0.75;
/** Renk yoksa (dolgu ve çizgi kapalı) blob bu renkle boyar. */
const FALLBACK_COLOR = "#16171b";

type Kind = "blob" | "erase";

const SPECS: Record<Kind, { id: string; label: string; shortcut: string; hint: string }> = {
  blob: {
    id: "blob",
    label: "Blob",
    shortcut: "o",
    hint: "Drag to paint a filled shape with the fill color. Strokes that touch a shape of the same color without a line merge into it. [ and ] change the brush size.",
  },
  erase: {
    id: "erase",
    label: "Erase",
    shortcut: "x",
    hint: "Drag over shapes to erase: filled areas are cut away and lines split where you erase. [ and ] change the eraser size.",
  },
};

/** Fırça izi: sürüklenen yol ve fırçanın kalınlığıyla kapalı dış hat (katman koordinatında). */
function brushOutline(path: readonly Vec2[], width: number): Vec2[][] {
  const points =
    path.length === 1 && path[0] ? [path[0], { x: path[0].x + 0.01, y: path[0].y }] : path;
  const contour: Contour = {
    id: "brush",
    closed: false,
    points: points.map((p) => createPoint(p.x, p.y)),
  };
  return strokeOutline(contour, width);
}

/** Blob fırça ve silgi: aynı fırça davranışı, bırakınca farklı komut. */
export function createRegionBrushTool(kind: Kind): Tool {
  const spec = SPECS[kind];
  let path: Vec2[] | null = null;
  let pixelSize = 1;
  let worldPixelSize = 1;
  /** İmlecin dünya konumu (fırça dairesi için). */
  let cursor: Vec2 | null = null;

  const colorOf = (ctx: ToolContext) => {
    const { fill, stroke } = ctx.currentStyle();
    return fill ?? stroke ?? FALLBACK_COLOR;
  };

  const finish = (ctx: ToolContext) => {
    const drawn = path;
    path = null;
    ctx.invalidate();
    const layer = ctx.activeLayer();
    if (!drawn || drawn.length === 0 || !layer) return;
    const outline = brushOutline(drawn, ctx.toolSize(kind) * pixelSize);
    const precision = { step: STEP_PX * pixelSize, tolerance: TOLERANCE_PX * pixelSize };
    if (kind === "blob") {
      ctx.execute(blobPaint(ctx.doc(), layer.id, outline, colorOf(ctx), precision));
    } else {
      ctx.execute(eraseRegion(ctx.doc(), layer.id, outline, precision));
    }
    ctx.setSelection([]);
  };

  return {
    id: spec.id,
    label: spec.label,
    shortcut: spec.shortcut,
    cursor: "crosshair",
    showsPoints: false,
    hint: spec.hint,

    pointerDown(e, ctx) {
      if (!ctx.activeLayer()) return;
      path = [e.point];
      pixelSize = e.pixelSize;
      worldPixelSize = e.worldPixelSize;
      cursor = e.worldPoint;
    },

    pointerMove(e, ctx) {
      cursor = e.worldPoint;
      if (path) {
        const last = path.at(-1);
        if (!last || distance(last, e.point) >= SAMPLE_SPACING_PX * e.pixelSize) path.push(e.point);
      }
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      if (path) path.push(e.point);
      finish(ctx);
    },

    pointerLeave(ctx) {
      // Sürükleme sürerken (işaretçi yakalı) yalnızca daireyi gizle.
      cursor = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key === "Escape" && path) {
        path = null;
        ctx.invalidate();
        return true;
      }
      return ctx.stepToolSize(kind, e.key);
    },

    overlay(ctx) {
      const radius = (ctx.toolSize(kind) / 2) * ctx.viewPixelSize();
      const layer = ctx.resolvedLayer();
      // İz, bırakınca oluşacak kalınlık ve renkle çizilirken görünür (dünya koordinatında).
      const preview =
        path && layer
          ? {
              paintStroke: {
                points: path.map((p) => transformPoint(layer.matrix, p)),
                width: ctx.toolSize(kind) * worldPixelSize,
                color: colorOf(ctx),
                erase: kind === "erase",
              },
            }
          : {};
      const center =
        cursor ??
        (path?.at(-1) && layer ? transformPoint(layer.matrix, path.at(-1) as Vec2) : null);
      return { ...preview, ...(center ? { brush: { center, radius } } : {}) };
    },

    deactivate() {
      path = null;
      cursor = null;
    },
  };
}

export const createBlobTool = () => createRegionBrushTool("blob");
export const createEraseTool = () => createRegionBrushTool("erase");
