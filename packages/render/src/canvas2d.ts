import {
  EMPTY_OVERLAY,
  hitTestScene,
  isStraight,
  segmentCount,
  segmentEnds,
  type Contour,
  type Overlay,
  type OverlayPoint,
  type ResolvedScene,
} from "@kare/core";
import type { Cubic, Segment, Vec2 } from "@kare/geometry";
import type { Renderer } from "./renderer";
import { worldToScreen, type Viewport } from "./viewport";

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Canvas2DTheme {
  readonly workspace: string;
  readonly paper: string;
  readonly paperBorder: string;
  readonly paperShadow: string;
  readonly accent: string;
  readonly accentFill: string;
  readonly handleFill: string;
  readonly handleStroke: string;
}

export const DEFAULT_CANVAS_THEME: Canvas2DTheme = {
  workspace: "#1b1c1f",
  paper: "#ffffff",
  paperBorder: "rgba(0, 0, 0, 0.4)",
  paperShadow: "rgba(0, 0, 0, 0.5)",
  accent: "#3d74ff",
  accentFill: "rgba(61, 116, 255, 0.12)",
  handleFill: "#ffffff",
  handleStroke: "#16171b",
};

/** Ekran pikseli cinsinden tutamaç boyutları. */
const HANDLE_SIZE = 7;
const HANDLE_SIZE_HOVER = 9;
const CURVE_HANDLE_RADIUS = 3.5;

/** Konturu geçerli yola ekler; kolsuz parçalar düz çizgi, diğerleri kübik bezier olur. */
function traceContour(ctx: Context2D, contour: Contour) {
  const first = contour.points[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    const { a, b } = ends;
    if (isStraight(a, b)) {
      ctx.lineTo(b.x, b.y);
    } else {
      ctx.bezierCurveTo(
        a.x + a.handleOut.x,
        a.y + a.handleOut.y,
        b.x + b.handleIn.x,
        b.y + b.handleIn.y,
        b.x,
        b.y,
      );
    }
  }
  if (contour.closed) ctx.closePath();
}

function drawScene(ctx: Context2D, scene: ResolvedScene, theme: Canvas2DTheme, viewport: Viewport) {
  const { zoom, pixelRatio: dpr } = viewport;
  ctx.save();
  // Gölge ayarları dönüşümden etkilenmez, cihaz pikseli cinsindendir.
  ctx.shadowColor = theme.paperShadow;
  ctx.shadowBlur = 24 * dpr;
  ctx.shadowOffsetY = 4 * dpr;
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, scene.width, scene.height);
  ctx.restore();

  ctx.strokeStyle = theme.paperBorder;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(0, 0, scene.width, scene.height);

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const layer of scene.layers) {
    if (!layer.visible) continue;
    for (const shape of layer.shapes) {
      const { fill, stroke, strokeWidth, fillRule } = shape.style;

      // Yalnızca kapalı konturlar doldurulur; hepsi tek yolda, böylece delikler oluşur.
      const closed = shape.contours.filter((c) => c.closed && c.points.length > 1);
      if (fill !== null && closed.length > 0) {
        ctx.beginPath();
        for (const contour of closed) traceContour(ctx, contour);
        ctx.fillStyle = fill;
        ctx.fill(fillRule);
      }

      if (stroke !== null && strokeWidth > 0) {
        ctx.beginPath();
        for (const contour of shape.contours) traceContour(ctx, contour);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }
    }
  }
}

/** Editör katmanı ekran uzayında çizilir; böylece tutamaçlar zoom'dan bağımsız boyuttadır. */
function drawOverlay(ctx: Context2D, overlay: Overlay, viewport: Viewport, theme: Canvas2DTheme) {
  const screen = (p: Vec2) => worldToScreen(viewport, p);
  const line = ({ a, b }: Segment) => {
    const sa = screen(a);
    const sb = screen(b);
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();
  };
  const curve = ([p0, p1, p2, p3]: Cubic) => {
    const [s0, s1, s2, s3] = [screen(p0), screen(p1), screen(p2), screen(p3)];
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.bezierCurveTo(s1.x, s1.y, s2.x, s2.y, s3.x, s3.y);
    ctx.stroke();
  };

  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  overlay.highlightedCurves.forEach(curve);

  if (overlay.previewLine) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    line(overlay.previewLine);
    ctx.restore();
  }

  if (overlay.selectionRect) {
    const r = overlay.selectionRect;
    const a = screen(r);
    const b = screen({ x: r.x + r.width, y: r.y + r.height });
    ctx.fillStyle = theme.accentFill;
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(a.x) + 0.5, Math.round(a.y) + 0.5, b.x - a.x, b.y - a.y);
  }

  ctx.lineWidth = 1;
  for (const handle of overlay.handles) {
    ctx.strokeStyle = theme.accent;
    line({ a: handle.anchor, b: handle.tip });
    const tip = screen(handle.tip);
    ctx.beginPath();
    ctx.arc(
      tip.x,
      tip.y,
      handle.hover ? CURVE_HANDLE_RADIUS + 1.5 : CURVE_HANDLE_RADIUS,
      0,
      2 * Math.PI,
    );
    ctx.fillStyle = handle.hover ? theme.accent : theme.handleFill;
    ctx.fill();
    ctx.stroke();
  }

  const drawPoint = (p: OverlayPoint) => {
    const s = screen(p);
    const size = p.state === "hover" ? HANDLE_SIZE_HOVER : HANDLE_SIZE;
    const x = Math.round(s.x - size / 2) + 0.5;
    const y = Math.round(s.y - size / 2) + 0.5;
    ctx.fillStyle = p.state === "selected" ? theme.accent : theme.handleFill;
    ctx.strokeStyle = p.state === "normal" ? theme.handleStroke : theme.accent;
    ctx.fillRect(x, y, size, size);
    ctx.strokeRect(x, y, size, size);
  };
  // Seçili ve vurgulu noktalar üstte kalsın.
  for (const p of overlay.points) if (p.state === "normal") drawPoint(p);
  for (const p of overlay.points) if (p.state !== "normal") drawPoint(p);
}

/**
 * Canvas2D renderer. Bağlamı (context) dışarıdan alır ve global DOM'a dokunmaz;
 * böylece ileride OffscreenCanvas ile bir Worker içinde de çalışabilir.
 */
export function createCanvas2DRenderer(
  ctx: Context2D,
  theme: Canvas2DTheme = DEFAULT_CANVAS_THEME,
): Renderer {
  return {
    render(scene, viewport, overlay = EMPTY_OVERLAY) {
      const { pixelRatio: dpr, zoom, panX, panY } = viewport;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = theme.workspace;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);
      drawScene(ctx, scene, theme, viewport);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawOverlay(ctx, overlay, viewport, theme);
    },

    hitTest(scene, point, tolerance) {
      return hitTestScene(scene, point, tolerance);
    },
  };
}
