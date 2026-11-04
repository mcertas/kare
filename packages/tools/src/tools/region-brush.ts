import { blobPaint, createPoint, eraseRegion, strokeOutline, type Contour } from "@kare/core";
import { distance, transformPoint, type Vec2 } from "@kare/geometry";
import type { Tool, ToolContext } from "../tool";

const SAMPLE_SPACING_PX = 1.5;
/** Örnekleme ve sadeleştirme payı, ekran pikseli. */
const STEP_PX = 1.5;
const TOLERANCE_PX = 0.75;
const MIN_SIZE_PX = 4;
const MAX_SIZE_PX = 400;
const SIZE_STEP = 1.25;
/** Renk yoksa (dolgu ve çizgi kapalı) blob bu renkle boyar. */
const FALLBACK_COLOR = "#16171b";

type Kind = "blob" | "erase";

const SPECS: Record<
  Kind,
  { id: string; label: string; shortcut: string; size: number; hint: string }
> = {
  blob: {
    id: "blob",
    label: "Blob",
    shortcut: "o",
    size: 24,
    hint: "Drag to paint a filled shape with the fill color. Strokes that touch a shape of the same color without a line merge into it. [ and ] change the brush size.",
  },
  erase: {
    id: "erase",
    label: "Erase",
    shortcut: "x",
    size: 30,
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
  let sizePx = spec.size;
  let path: Vec2[] | null = null;
  let pixelSize = 1;
  /** İmlecin dünya konumu (fırça dairesi için). */
  let cursor: Vec2 | null = null;

  const finish = (ctx: ToolContext) => {
    const drawn = path;
    path = null;
    ctx.invalidate();
    const layer = ctx.activeLayer();
    if (!drawn || drawn.length === 0 || !layer) return;
    const outline = brushOutline(drawn, sizePx * pixelSize);
    const precision = { step: STEP_PX * pixelSize, tolerance: TOLERANCE_PX * pixelSize };
    if (kind === "blob") {
      const { fill, stroke } = ctx.currentStyle();
      ctx.execute(
        blobPaint(ctx.doc(), layer.id, outline, fill ?? stroke ?? FALLBACK_COLOR, precision),
      );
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
      if (e.key !== "]" && e.key !== "[") return false;
      sizePx =
        e.key === "]"
          ? Math.min(MAX_SIZE_PX, sizePx * SIZE_STEP)
          : Math.max(MIN_SIZE_PX, sizePx / SIZE_STEP);
      ctx.invalidate();
      return true;
    },

    overlay(ctx) {
      const radius = (sizePx / 2) * ctx.viewPixelSize();
      const layer = ctx.resolvedLayer();
      // İz önizlemesi katman koordinatında; daire dünya koordinatında.
      const preview = path && layer ? { previewPolyline: path } : {};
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
