import {
  findLayer,
  setShapeStyle,
  simplifyShapes,
  simplifyTolerance,
  weldPoints,
  type Id,
  type KareDocument,
  type PathPoint,
} from "@kare/core";
import { distance, transformPoint, type Vec2 } from "@kare/geometry";
import { allPointIds, beginPointDrag, selectedShapes, type PointDrag } from "../points";
import { fillLink, type Tool, type ToolContext, type ToolPointerEvent } from "../tool";

// Nokta araçları (v1.2): Weld, Magnet, Simplify.

const SIZE_STEP = 1.25;

/** `[` / `]` ile bir boyutu büyütür ya da küçültür; tuş bunlardan biri değilse `null`. */
function resize(key: string, value: number, min: number, max: number): number | null {
  if (key === "]") return Math.min(max, value * SIZE_STEP);
  if (key === "[") return Math.max(min, value / SIZE_STEP);
  return null;
}

/** Etkin katmanın görünen noktaları (katman koordinatında). */
const visiblePoints = (ctx: ToolContext): PathPoint[] =>
  ctx.resolvedLayer()?.shapes.flatMap((s) => s.contours.flatMap((c) => c.points)) ?? [];

const toWorld = (ctx: ToolContext, p: Vec2): Vec2 => {
  const layer = ctx.resolvedLayer();
  return layer ? transformPoint(layer.matrix, p) : p;
};

/** Yapışma toleransı, ekran pikseli. */
const WELD_RADIUS_PX = 10;

/**
 * Weld: bir noktayı başka bir noktanın üstüne sürükle. Bırakınca açık çizgilerin uçları
 * kaynaşır (aynı çizginin iki ucu şekli kapatır, iki çizgi birleşir); başka noktalar yalnızca
 * hedefin üstüne konur. Yaklaşınca nokta hedefe yapışır ve hedef daireyle gösterilir.
 */
export function createWeldTool(): Tool {
  let drag: {
    readonly pointId: Id;
    readonly origin: Vec2;
    readonly start: Vec2;
    readonly layerId: Id;
    readonly transaction: string;
    readonly move: PointDrag | null;
    target: PathPoint | null;
  } | null = null;

  const targetAt = (ctx: ToolContext, e: ToolPointerEvent, exclude: Id): PathPoint | null => {
    let best: PathPoint | null = null;
    let bestDistance = WELD_RADIUS_PX * e.pixelSize;
    for (const p of visiblePoints(ctx)) {
      if (p.id === exclude) continue;
      const d = distance(p, e.point);
      if (d <= bestDistance) {
        best = p;
        bestDistance = d;
      }
    }
    return best;
  };

  return {
    id: "weld",
    label: "Weld",
    shortcut: "j",
    cursor: "default",
    hint: "Drag a point onto another point and release to join them. Joining the two ends of a line closes and fills the shape; joining the ends of two lines makes one line. Other points are just placed on top of the target.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      const hit = layer && ctx.hitTest(e);
      if (!layer || hit?.kind !== "point") return;
      const point = visiblePoints(ctx).find((p) => p.id === hit.pointId);
      if (!point) return;
      ctx.setSelection([hit.pointId]);
      const transaction = ctx.beginTransaction();
      drag = {
        pointId: hit.pointId,
        origin: { x: point.x, y: point.y },
        start: e.point,
        layerId: layer.id,
        transaction,
        move: beginPointDrag(ctx, e.point, transaction),
        target: null,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) return;
      drag.target = targetAt(ctx, e, drag.pointId);
      const t = drag.target;
      // Hedefe yaklaşınca nokta tam üstüne yapışır.
      const at = t
        ? { x: drag.start.x + t.x - drag.origin.x, y: drag.start.y + t.y - drag.origin.y }
        : e.point;
      drag.move?.update(at, t ? undefined : e);
      ctx.invalidate();
    },

    pointerUp(_e, ctx) {
      const done = drag;
      drag = null;
      ctx.invalidate();
      if (!done?.target) return;
      const command = weldPoints(ctx.doc(), done.layerId, done.pointId, done.target.id);
      if (!command) return;
      ctx.execute(command, done.transaction);
      ctx.setSelection([done.target.id]);
      // Şekli kapatan kaynak, Add Point gibi dolguyu da verir (dolgusuzsa geçerli renkle).
      const layer = ctx.activeLayer();
      const shape = layer?.shapes.find((sh) =>
        sh.contours.some((c) => c.closed && c.points.some((p) => p.id === done.target?.id)),
      );
      const current = ctx.currentStyle();
      const { fill } = current;
      if (layer && shape && shape.style.fill === null && fill !== null) {
        ctx.execute(
          setShapeStyle(ctx.doc(), layer.id, new Set([shape.id]), { fill, ...fillLink(current) }),
          done.transaction,
        );
      }
    },

    overlay(ctx) {
      const t = drag?.target;
      return t
        ? { brush: { center: toWorld(ctx, t), radius: WELD_RADIUS_PX * ctx.viewPixelSize() } }
        : {};
    },

    deactivate() {
      drag = null;
    },
  };
}

const MAGNET_START_PX = 60;

/**
 * Magnet (Moho'daki gibi): bir yerden sürükle, çevresindeki noktalar uzaklıkla azalarak gelsin.
 * Etki alanı imleçteki dairedir; `[` / `]` boyutunu değiştirir.
 */
export function createMagnetTool(): Tool {
  let radiusPx = MAGNET_START_PX;
  let drag: PointDrag | null = null;
  let cursor: Vec2 | null = null;

  return {
    id: "magnet",
    label: "Magnet",
    shortcut: "q",
    cursor: "grab",
    showsPoints: false,
    hint: "Drag anywhere on a drawing: nearby points follow, less the farther they are from where you grabbed. The circle shows the reach; [ and ] change its size.",

    pointerDown(e, ctx) {
      if (!ctx.activeLayer()) return;
      const radius = radiusPx * e.pixelSize;
      const weights = new Map<Id, number>();
      for (const p of visiblePoints(ctx)) {
        const d = distance(p, e.point);
        if (d >= radius) continue;
        const t = 1 - (d / radius) ** 2;
        weights.set(p.id, t * t);
      }
      drag =
        weights.size > 0 ? beginPointDrag(ctx, e.point, ctx.beginTransaction(), weights) : null;
    },

    pointerMove(e, ctx) {
      cursor = e.worldPoint;
      drag?.update(e.point);
      ctx.invalidate();
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      cursor = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      const next = resize(e.key, radiusPx, 10, 800);
      if (next === null) return false;
      radiusPx = next;
      ctx.invalidate();
      return true;
    },

    overlay(ctx) {
      return cursor ? { brush: { center: cursor, radius: radiusPx * ctx.viewPixelSize() } } : {};
    },

    deactivate() {
      drag = null;
      cursor = null;
    },
  };
}

/** `[` ve `]` tuşlarının Simplify gücünü değiştirme adımı. */
const STRENGTH_STEP = 5;

interface SimplifySession {
  readonly layerId: Id;
  readonly shapeIds: ReadonlySet<Id>;
  readonly transaction: string;
  /** Sadeleştirmeden önceki ve şu anki doküman; şu anki değiştiyse oturum biter. */
  readonly before: KareDocument;
  after: KareDocument;
  /** Baştaki seçim: güç azalınca geri gelen noktalar yeniden seçilir. */
  readonly selection: ReadonlySet<Id>;
}

/**
 * Simplify: bir şekle tıkla, gereksiz noktaları atılsın (şekli bozmadan). Tıklanan şekil
 * seçiliyse bütün seçili şekiller sadeleşir. Ne kadar atılacağını güç (seçenek çubuğundaki
 * Strength, `[` / `]`) belirler; tıkladıktan sonra değişen güç aynı şekle, hep ilk hâlinden
 * hesaplanarak uygulanır (ADR 0087).
 */
export function createSimplifyTool(): Tool {
  let session: SimplifySession | null = null;

  const pointCount = (doc: KareDocument, { layerId, shapeIds }: SimplifySession) => {
    const layer = findLayer(doc, layerId);
    if (layer?.type !== "vector") return 0;
    return layer.shapes
      .filter((s) => shapeIds.has(s.id))
      .reduce((n, s) => n + s.contours.reduce((m, c) => m + c.points.length, 0), 0);
  };

  const apply = (ctx: ToolContext, s: SimplifySession) => {
    const strength = ctx.simplifyStrength();
    const command = simplifyShapes(s.before, s.layerId, s.shapeIds, (shape) =>
      simplifyTolerance(shape, strength),
    );
    const before = pointCount(s.before, s);
    const after = pointCount(command.apply(s.before), s);
    // Atılacak nokta yoksa geri alma adımı eklenmez; güç artınca oturum sürer.
    if (after !== pointCount(s.after, s)) {
      const keepSelection = ctx.selection().size > 0;
      ctx.execute(command, s.transaction);
      s.after = ctx.doc();
      if (keepSelection) {
        const layer = ctx.activeLayer();
        const remaining = new Set(layer ? allPointIds(layer) : []);
        ctx.setSelection([...s.selection].filter((id) => remaining.has(id)));
      }
    }
    ctx.setSimplified({ before, after });
  };

  return {
    id: "simplify",
    label: "Simplify",
    shortcut: "k",
    cursor: "pointer",
    hint: "Click a shape to remove points it doesn't need, keeping its look. Strength sets how much: change it after the click and the same shape updates. If the shape is selected, all selected shapes are simplified. [ and ] make it gentler or stronger. Points you curved by hand are kept.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      const hit = layer && ctx.hitTest(e);
      if (!layer || !hit) return;
      // Aynı şekle yeniden tıklamak baştan başlatmaz: güç yine ilk hâlden hesaplanır.
      if (session?.after === ctx.doc() && session.shapeIds.has(hit.shapeId)) return;
      const selection = ctx.selection();
      const shape = layer.shapes.find((s) => s.id === hit.shapeId);
      const selected = shape?.contours.some((c) => c.points.some((p) => selection.has(p.id)));
      const shapeIds = new Set(
        selected ? selectedShapes(layer, selection).map((s) => s.id) : [hit.shapeId],
      );
      const doc = ctx.doc();
      session = {
        layerId: layer.id,
        shapeIds,
        transaction: ctx.beginTransaction(),
        before: doc,
        after: doc,
        selection,
      };
      apply(ctx, session);
    },

    settingsChanged(ctx) {
      if (session?.after === ctx.doc()) apply(ctx, session);
    },

    keyDown(e, ctx) {
      if (e.key !== "[" && e.key !== "]") return false;
      ctx.setSimplifyStrength(
        ctx.simplifyStrength() + (e.key === "]" ? STRENGTH_STEP : -STRENGTH_STEP),
      );
      return true;
    },

    deactivate(ctx) {
      session = null;
      ctx.setSimplified(null);
    },
  };
}
