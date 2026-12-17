import { setShapeStyle, type GradientFill, type Id, type Shape } from "@kare/core";
import { distance, type Vec2 } from "@kare/geometry";
import { shapePointIds } from "../points";
import type { Tool, ToolContext } from "../tool";

/** Uç tutamaçlarını yakalama yarıçapı, ekran pikseli. */
const HANDLE_RADIUS_PX = 8;
const ANGLE_SNAP_DEG = 15;

interface Drag {
  readonly layerId: Id;
  readonly shapeId: Id;
  readonly transaction: string;
  readonly gradient: GradientFill;
  /** Sürüklenen uç; yeni yön çizilirken `to`. */
  readonly end: "from" | "to";
  /** Yeni yön çiziliyorsa başlangıç noktası (sabit kalan uç). */
  readonly anchor: Vec2;
}

/** Shift ile yön 15° adımlara oturur. */
function snapAngle(anchor: Vec2, p: Vec2): Vec2 {
  const length = distance(anchor, p);
  const step = (ANGLE_SNAP_DEG * Math.PI) / 180;
  const angle = Math.round(Math.atan2(p.y - anchor.y, p.x - anchor.x) / step) * step;
  return { x: anchor.x + Math.cos(angle) * length, y: anchor.y + Math.sin(angle) * length };
}

/**
 * Gradient: bir şeklin üstünde sürükle, gradyan sürüklenen yönde baştan sona uzansın (şeklin
 * gradyanı yoksa dolgu renginden beyaza doğrusal bir gradyan oluşur). Uçlardaki tutamaçları
 * sürüklemek yalnızca o ucu taşır. Shift: 15° adımlar. Dairesel gradyanda başlangıç merkezdir.
 */
export function createGradientTool(): Tool {
  let drag: Drag | null = null;
  /** Tutamaçları gösterilen şekil (en son üzerinde çalışılan ya da üzerine gelinen). */
  let shown: Id | null = null;

  const shapeOf = (ctx: ToolContext, id: Id | null): Shape | undefined =>
    id === null ? undefined : ctx.activeLayer()?.shapes.find((s) => s.id === id);

  return {
    id: "gradient",
    label: "Gradient",
    shortcut: "u",
    cursor: "crosshair",
    showsPoints: false,
    hint: "Drag across a shape to set its gradient from start to end; a shape without one gets a gradient from its fill color to white. Drag the round ends to adjust them. Shift: 15° steps. Then pick Linear or Radial and edit the colors in the options bar.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const radius = HANDLE_RADIUS_PX * e.pixelSize;
      // Önce gösterilen gradyanın uçları.
      const current = shapeOf(ctx, shown);
      const g = current?.style.fillGradient;
      if (current && g) {
        const end =
          distance(e.point, g.from) <= radius
            ? "from"
            : distance(e.point, g.to) <= radius
              ? "to"
              : null;
        if (end) {
          ctx.setSelection(shapePointIds(current));
          drag = {
            layerId: layer.id,
            shapeId: current.id,
            transaction: ctx.beginTransaction(),
            gradient: g,
            end,
            anchor: end === "from" ? g.to : g.from,
          };
          return;
        }
      }
      const hit = ctx.hitTest(e, { includeUnfilled: true });
      const shape = hit && layer.shapes.find((s) => s.id === hit.shapeId);
      if (!shape) return;
      shown = shape.id;
      // Şekil seçilir: seçenek çubuğundaki Fill kutusu onun gradyanını düzenler.
      ctx.setSelection(shapePointIds(shape));
      const color = shape.style.fill ?? ctx.currentStyle().fill ?? "#000000";
      const base: GradientFill = shape.style.fillGradient ?? {
        type: "linear",
        from: e.point,
        to: e.point,
        stops: [
          { offset: 0, color },
          { offset: 1, color: color.toLowerCase() === "#ffffff" ? "#000000" : "#ffffff" },
        ],
      };
      drag = {
        layerId: layer.id,
        shapeId: shape.id,
        transaction: ctx.beginTransaction(),
        gradient: { ...base, from: e.point, to: e.point },
        end: "to",
        anchor: e.point,
      };
      ctx.invalidate();
    },

    pointerMove(e, ctx) {
      if (!drag) {
        // Üzerine gelinen şeklin gradyanı varsa tutamaçları gösterilir.
        const hit = ctx.hitTest(e, { includeUnfilled: true });
        const over = hit?.shapeId ?? null;
        if (over !== null && over !== shown && shapeOf(ctx, over)?.style.fillGradient) {
          shown = over;
          ctx.invalidate();
        }
        return;
      }
      const p = e.shiftKey ? snapAngle(drag.anchor, e.point) : e.point;
      if (distance(p, drag.anchor) < 1e-6) return;
      const gradient: GradientFill =
        drag.end === "to"
          ? { ...drag.gradient, from: drag.anchor, to: p }
          : { ...drag.gradient, from: p };
      const shape = shapeOf(ctx, drag.shapeId);
      const fallback =
        shape?.style.fill === null ? { fill: gradient.stops[0]?.color ?? "#000000" } : {};
      ctx.execute(
        setShapeStyle(ctx.doc(), drag.layerId, new Set([drag.shapeId]), {
          fillGradient: gradient,
          fillTexture: undefined,
          ...fallback,
        }),
        drag.transaction,
      );
    },

    pointerUp() {
      drag = null;
    },

    overlay(ctx) {
      const g = shapeOf(ctx, shown)?.style.fillGradient;
      return g ? { handles: [{ anchor: g.from, tip: g.to, hover: drag !== null }] } : {};
    },

    deactivate() {
      drag = null;
      shown = null;
    },
  };
}
