import { addShape, createPoint, createShape, DEFAULT_STYLE, type PathPoint } from "@kare/core";
import type { Rect, Vec2 } from "@kare/geometry";
import type { Tool, ToolContext } from "../tool";

/** Bundan küçük sürükleme şekil oluşturmaz, ekran pikseli. */
const MIN_SIZE_PX = 3;
/** Çeyrek çemberi kübik bezierle yaklaşıklamak için kol oranı. */
const KAPPA = 0.5522847498;
/** Elips önizlemesindeki parça sayısı. */
const PREVIEW_SEGMENTS = 48;

export type ShapeKind = "rectangle" | "ellipse";

/**
 * Sürükleme kutusu: köşeden köşeye; Shift: kare/daire; Alt: başlangıç noktası merkez olur.
 * Katman koordinatında.
 */
export function dragBox(start: Vec2, end: Vec2, square: boolean, fromCenter: boolean): Rect {
  let dx = end.x - start.x;
  let dy = end.y - start.y;
  if (square) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * size;
    dy = Math.sign(dy || 1) * size;
  }
  const x0 = fromCenter ? start.x - dx : start.x;
  const y0 = fromCenter ? start.y - dy : start.y;
  const x1 = start.x + dx;
  const y1 = start.y + dy;
  return {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    width: Math.abs(x1 - x0),
    height: Math.abs(y1 - y0),
  };
}

/** Dikdörtgen: dört köşe noktası, sol üstten saat yönünde. */
export function rectanglePoints(box: Rect): PathPoint[] {
  const { x, y, width, height } = box;
  return [
    createPoint(x, y),
    createPoint(x + width, y),
    createPoint(x + width, y + height),
    createPoint(x, y + height),
  ];
}

/** Elips: dört nokta (üst, sağ, alt, sol) ve simetrik kollar. */
export function ellipsePoints(box: Rect): PathPoint[] {
  const rx = box.width / 2;
  const ry = box.height / 2;
  const cx = box.x + rx;
  const cy = box.y + ry;
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  const point = (x: number, y: number, handleOut: Vec2): PathPoint => ({
    ...createPoint(x, y),
    mode: "symmetric",
    handleOut,
    handleIn: { x: -handleOut.x, y: -handleOut.y },
  });
  return [
    point(cx, cy - ry, { x: kx, y: 0 }),
    point(cx + rx, cy, { x: 0, y: ky }),
    point(cx, cy + ry, { x: -kx, y: 0 }),
    point(cx - rx, cy, { x: 0, y: -ky }),
  ];
}

function previewOutline(kind: ShapeKind, box: Rect): Vec2[] {
  const { x, y, width, height } = box;
  if (kind === "rectangle") {
    return [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
      { x, y },
    ];
  }
  return Array.from({ length: PREVIEW_SEGMENTS + 1 }, (_, i) => {
    const t = (i / PREVIEW_SEGMENTS) * 2 * Math.PI;
    return {
      x: x + width / 2 + (Math.cos(t) * width) / 2,
      y: y + height / 2 + (Math.sin(t) * height) / 2,
    };
  });
}

const DEFINITIONS: Record<ShapeKind, Pick<Tool, "id" | "label" | "shortcut" | "hint">> = {
  rectangle: {
    id: "rectangle",
    label: "Rectangle",
    shortcut: "r",
    hint: "Drag to draw a rectangle. Shift: square. Alt: draw from the center.",
  },
  ellipse: {
    id: "ellipse",
    label: "Ellipse",
    shortcut: "e",
    hint: "Drag to draw an ellipse. Shift: circle. Alt: draw from the center.",
  },
};

/** Dikdörtgen veya elips çizen araç; şekil geçerli renklerle oluşur ve noktaları seçilir. */
export function createShapeTool(kind: ShapeKind): Tool {
  let drag: { start: Vec2; end: Vec2; square: boolean; fromCenter: boolean } | null = null;

  const box = () => drag && dragBox(drag.start, drag.end, drag.square, drag.fromCenter);

  const finish = (ctx: ToolContext, pixelSize: number) => {
    const layer = ctx.activeLayer();
    const rect = box();
    if (!layer || !rect) return;
    const min = MIN_SIZE_PX * pixelSize;
    if (rect.width < min || rect.height < min) return;
    const points = kind === "rectangle" ? rectanglePoints(rect) : ellipsePoints(rect);
    const { fill, stroke, strokeWidth, brush } = ctx.currentStyle();
    // Dolgusu da çizgisi de yoksa görünmez olurdu; varsayılan çizgiyi kullan.
    const shape = createShape(
      points,
      {
        fill,
        stroke: fill === null && stroke === null ? DEFAULT_STYLE.stroke : stroke,
        strokeWidth,
        ...(brush ? { brush } : {}),
      },
      true,
    );
    ctx.execute(addShape(ctx.doc(), layer.id, shape));
    ctx.setSelection(points.map((p) => p.id));
  };

  return {
    ...DEFINITIONS[kind],
    cursor: "crosshair",

    pointerDown(e, ctx) {
      if (!ctx.activeLayer()) return;
      const start = ctx.snap(e.point);
      drag = { start, end: start, square: e.shiftKey, fromCenter: e.altKey };
      ctx.invalidate();
    },

    pointerMove(e, ctx) {
      if (!drag) return;
      drag = { ...drag, end: ctx.snap(e.point), square: e.shiftKey, fromCenter: e.altKey };
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      if (!drag) return;
      drag = { ...drag, end: ctx.snap(e.point), square: e.shiftKey, fromCenter: e.altKey };
      finish(ctx, e.pixelSize);
      drag = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key !== "Escape" || !drag) return false;
      drag = null;
      ctx.invalidate();
      return true;
    },

    overlay() {
      const rect = box();
      return rect ? { previewPolyline: previewOutline(kind, rect) } : {};
    },

    deactivate() {
      drag = null;
    },
  };
}
