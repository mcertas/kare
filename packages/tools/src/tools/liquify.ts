import { refineUnderBrush, setPointPositions, type Id } from "@kare/core";
import { distance, invert, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import type { LiquifyMode, Tool, ToolContext, ToolPointerEvent } from "../tool";

// Liquify (v2.23): fırçayı çizimin üzerinde gezdirerek noktaları biçimlendirme. Magnet tutup
// sürükler (etki tutulduğu anda sabitlenir); Liquify fırçanın o anki yerindeki noktaları her
// harekette biraz etkiler, fırça gezdikçe çizim yoğrulur (Photoshop'taki Liquify gibi).
// Push hareket yönünde iter; Twirl döndürür; Pinch merkeze toplar. Alt: Twirl ters yöne,
// Pinch dışarı (Bloat). Bütün vuruş tek geri alma adımıdır.

const LIQUIFY_START_PX = 50;
const SIZE_STEP = 1.25;
/** Push'ta fırça merkezindeki noktanın fırçanın hareketini izleme oranı. */
const PUSH_STRENGTH = 0.8;
/** Twirl'de her harekette merkezdeki dönüş (radyan). */
const TWIRL_STEP = 0.08;
/** Pinch'te her harekette merkezdeki yaklaşma oranı. */
const PINCH_STEP = 0.06;
/**
 * Fırçanın altındaki kenarlar en çok fırça yarıçapının bu oranı uzunlukta olsun (v2.24): az
 * noktalı şekillere nokta eklenir ki fırça onları yumuşakça büksün.
 */
const REFINE_SPACING = 0.4;

/** Fırçanın etkisi: merkezde 1, kenarda 0 (yumuşak). */
export function liquifyFalloff(d: number, radius: number): number {
  if (d >= radius) return 0;
  const t = 1 - (d / radius) ** 2;
  return t * t;
}

/**
 * Bir noktanın bir fırça adımında yeni (görünen) konumu: `from` fırçanın önceki, `to` yeni
 * merkezi; `invert` Alt (ters Twirl, Bloat).
 */
export function liquifyStep(
  mode: LiquifyMode,
  p: Vec2,
  from: Vec2,
  to: Vec2,
  radius: number,
  invertDirection: boolean,
): Vec2 {
  const center = mode === "push" ? from : to;
  const w = liquifyFalloff(distance(p, center), radius);
  if (w === 0) return p;
  if (mode === "push") {
    return {
      x: p.x + (to.x - from.x) * w * PUSH_STRENGTH,
      y: p.y + (to.y - from.y) * w * PUSH_STRENGTH,
    };
  }
  if (mode === "twirl") {
    const a = (invertDirection ? -1 : 1) * TWIRL_STEP * w;
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    return {
      x: center.x + dx * Math.cos(a) - dy * Math.sin(a),
      y: center.y + dx * Math.sin(a) + dy * Math.cos(a),
    };
  }
  const k = (invertDirection ? -1 : 1) * PINCH_STEP * w;
  return { x: p.x + (center.x - p.x) * k, y: p.y + (center.y - p.y) * k };
}

interface Stroke {
  readonly layerId: Id;
  readonly transaction: string;
  /** Noktaların şu anki görünen konumları (katman koordinatında). */
  readonly shown: Map<Id, Vec2>;
  /** Kemiğe bağlı noktaların görünenden kayda dönüşümü. */
  readonly inverses: ReadonlyMap<Id, Mat2D>;
  /** Aksiyonların eklediği farklar (kayda yazılmaz). */
  readonly offsets: ReadonlyMap<Id, Vec2>;
  last: Vec2;
}

function beginStroke(ctx: ToolContext, at: Vec2): Stroke | null {
  const layer = ctx.resolvedLayer();
  if (!layer || !ctx.activeLayer()) return null;
  const shown = new Map<Id, Vec2>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const p of contour.points) shown.set(p.id, { x: p.x, y: p.y });
    }
  }
  if (shown.size === 0) return null;
  const inverses = new Map<Id, Mat2D>();
  for (const [id, m] of layer.pointDeforms) {
    const inverse = invert(m);
    if (inverse) inverses.set(id, inverse);
  }
  return {
    layerId: layer.id,
    transaction: ctx.beginTransaction(),
    shown,
    inverses,
    offsets: layer.pointOffsets,
    last: at,
  };
}

export function createLiquifyTool(): Tool {
  let radiusPx = LIQUIFY_START_PX;
  let stroke: Stroke | null = null;
  let cursor: Vec2 | null = null;

  /** Fırçanın altındaki seyrek kenarlara nokta ekler; yeni noktalar vuruşa katılır. */
  const refine = (ctx: ToolContext, at: Vec2, radius: number, s: Stroke) => {
    const command = refineUnderBrush(ctx.doc(), s.layerId, at, radius, radius * REFINE_SPACING);
    if (!command) return;
    ctx.execute(command, s.transaction);
    const layer = ctx.resolvedLayer();
    for (const shape of layer?.shapes ?? []) {
      for (const contour of shape.contours) {
        for (const p of contour.points) {
          if (!s.shown.has(p.id)) s.shown.set(p.id, { x: p.x, y: p.y });
        }
      }
    }
  };

  const apply = (ctx: ToolContext, e: ToolPointerEvent, s: Stroke) => {
    const mode = ctx.liquifyMode();
    const radius = radiusPx * e.pixelSize;
    refine(ctx, mode === "push" ? s.last : e.point, radius, s);
    const positions = new Map<Id, Vec2>();
    for (const [id, p] of s.shown) {
      const next = liquifyStep(mode, p, s.last, e.point, radius, e.altKey);
      if (next === p) continue;
      s.shown.set(id, next);
      const inverse = s.inverses.get(id);
      const stored = inverse ? transformPoint(inverse, next) : next;
      const offset = s.offsets.get(id);
      positions.set(id, offset ? { x: stored.x - offset.x, y: stored.y - offset.y } : stored);
    }
    s.last = e.point;
    if (positions.size === 0) return;
    ctx.execute(
      setPointPositions(ctx.doc(), s.layerId, positions, ctx.frame(), ctx.interpolation()),
      s.transaction,
    );
  };

  return {
    id: "liquify",
    label: "Liquify",
    shortcut: "7",
    cursor: "crosshair",
    showsPoints: false,
    hint: "Brush over a drawing to reshape it: Push moves it along with the brush, Twirl turns it, Pinch draws it in (Alt: the other way). The circle shows the brush; [ and ] change its size.",

    pointerDown(e, ctx) {
      stroke = beginStroke(ctx, e.point);
      // Twirl ve Pinch yerinde basınca da etkiler.
      if (stroke && ctx.liquifyMode() !== "push") apply(ctx, e, stroke);
    },

    pointerMove(e, ctx) {
      cursor = e.worldPoint;
      if (stroke) apply(ctx, e, stroke);
      ctx.invalidate();
    },

    pointerUp() {
      stroke = null;
    },

    pointerLeave(ctx) {
      cursor = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key === "]") radiusPx = Math.min(800, radiusPx * SIZE_STEP);
      else if (e.key === "[") radiusPx = Math.max(10, radiusPx / SIZE_STEP);
      else return false;
      ctx.invalidate();
      return true;
    },

    overlay(ctx) {
      return cursor ? { brush: { center: cursor, radius: radiusPx * ctx.viewPixelSize() } } : {};
    },

    deactivate() {
      stroke = null;
      cursor = null;
    },
  };
}
