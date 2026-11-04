import { pointWidth, setPointWidths, type Id, type PathPoint } from "@kare/core";
import { distance, type Vec2 } from "@kare/geometry";
import { hitPointIds } from "../points";
import type { Tool, ToolContext } from "../tool";

/** Sağa 50 ekran pikseli sürüklemek kalınlığı bir kat (çizgi kalınlığı kadar) artırır. */
const PIXELS_PER_STEP = 50;
const MAX_WIDTH = 20;
/** Yumuşak seçim: `]` ile açılınca başlangıç yarıçapı ve adımı (ekran pikseli). */
const FALLOFF_START_PX = 80;
const FALLOFF_MIN_PX = 20;
const FALLOFF_MAX_PX = 800;
const FALLOFF_STEP = 1.25;

interface Drag {
  readonly layerId: Id;
  readonly transaction: string;
  /** Sürükleme başında imlecin ekran x'i (dünya biriminde, piksele bölünmeden). */
  readonly startX: number;
  readonly pixelSize: number;
  /** Değişen noktalar: başlangıç kalınlığı ve değişime katılma oranı (0–1). */
  readonly points: ReadonlyMap<Id, { readonly from: number; readonly weight: number }>;
  /** Tutulan noktanın konumu (yumuşak seçim dairesi için, katman koordinatında). */
  readonly anchor: Vec2;
}

/**
 * Çizgi kalınlığı (Moho'daki Line Width): bir noktayı sağa sürükle kalınlaşsın, sola sürükle
 * incelsin. Seçili noktalar birlikte değişir; `]` yumuşak seçimi açar (yakındaki noktalar
 * uzaklıkla azalarak değişir), `[` küçültür ya da kapatır. Noktaya tıklamak onu seçer.
 */
export function createLineWidthTool(): Tool {
  let drag: Drag | null = null;
  let falloffPx = 0;
  let hover: Vec2 | null = null;

  const allPoints = (ctx: ToolContext): PathPoint[] =>
    ctx.resolvedLayer()?.shapes.flatMap((s) => s.contours.flatMap((c) => c.points)) ?? [];

  return {
    id: "line-width",
    label: "Line Width",
    shortcut: "i",
    cursor: "ew-resize",
    hint: "Drag a point right to thicken the line there, left to thin it. Selected points change together. ] turns on soft selection (nearby points change less) and grows it, [ shrinks or turns it off. A pen's pressure sets the width while drawing with Pencil.",

    pointerDown(e, ctx) {
      const layer = ctx.resolvedLayer();
      if (!layer) return;
      const hit = ctx.hitTest(e);
      const source = ctx.activeLayer();
      if (!hit || hit.kind !== "point" || !source) {
        if (!e.shiftKey) ctx.setSelection([]);
        return;
      }
      const selection = new Set(ctx.selection());
      if (e.shiftKey) {
        if (!selection.delete(hit.pointId)) selection.add(hit.pointId);
        ctx.setSelection(selection);
        return;
      }
      if (!selection.has(hit.pointId)) ctx.setSelection(hitPointIds(source, hit));
      const chosen = ctx.selection();
      const points = allPoints(ctx);
      const anchors = points.filter((p) => chosen.has(p.id));
      const radius = falloffPx * e.pixelSize;
      const changed = new Map<Id, { from: number; weight: number }>();
      for (const p of points) {
        if (chosen.has(p.id)) {
          changed.set(p.id, { from: pointWidth(p), weight: 1 });
          continue;
        }
        if (radius <= 0) continue;
        const d = Math.min(...anchors.map((a) => distance(a, p)));
        if (d >= radius) continue;
        const t = 1 - (d / radius) ** 2;
        changed.set(p.id, { from: pointWidth(p), weight: t * t });
      }
      const anchor = points.find((p) => p.id === hit.pointId) ?? e.point;
      drag = {
        layerId: source.id,
        transaction: ctx.beginTransaction(),
        startX: e.worldPoint.x,
        pixelSize: e.worldPixelSize,
        points: changed,
        anchor,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        const hit = ctx.hitTest(e);
        const next =
          hit?.kind === "point" ? (allPoints(ctx).find((p) => p.id === hit.pointId) ?? null) : null;
        if (next !== hover) {
          hover = next;
          ctx.invalidate();
        }
        return;
      }
      const steps = (e.worldPoint.x - drag.startX) / drag.pixelSize / PIXELS_PER_STEP;
      const widths = new Map<Id, number>();
      for (const [id, { from, weight }] of drag.points) {
        widths.set(id, Math.min(MAX_WIDTH, Math.max(0, from + steps * weight)));
      }
      ctx.execute(setPointWidths(ctx.doc(), drag.layerId, widths), drag.transaction);
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      hover = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key !== "]" && e.key !== "[") return false;
      if (e.key === "]") {
        falloffPx =
          falloffPx === 0 ? FALLOFF_START_PX : Math.min(FALLOFF_MAX_PX, falloffPx * FALLOFF_STEP);
      } else {
        const smaller = falloffPx / FALLOFF_STEP;
        falloffPx = smaller < FALLOFF_MIN_PX ? 0 : smaller;
      }
      ctx.invalidate();
      return true;
    },

    overlay(ctx) {
      // Yumuşak seçim açıkken etki alanı tutulan ya da üzerine gelinen noktanın çevresinde.
      const center = drag?.anchor ?? hover;
      const layer = ctx.resolvedLayer();
      if (falloffPx <= 0 || !center || !layer) return {};
      const m = layer.matrix;
      const world = {
        x: m[0] * center.x + m[2] * center.y + m[4],
        y: m[1] * center.x + m[3] * center.y + m[5],
      };
      return { brush: { center: world, radius: falloffPx * ctx.viewPixelSize() } };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
