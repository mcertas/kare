import {
  segmentCount,
  updatePoints,
  withHandle,
  type HandleSide,
  type Id,
  type OverlayHandle,
  type PathPoint,
  type PointPatch,
} from "@kare/core";
import { add, distance, invert, isZero, sub, type Vec2 } from "@kare/geometry";
import { beginPointDrag, findPoint, hitPointIds, type PointDrag } from "../points";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

interface HandleRef {
  readonly pointId: Id;
  readonly side: HandleSide;
  readonly tip: Vec2;
}

type Mode =
  | {
      readonly kind: "handle";
      readonly pointId: Id;
      readonly side: HandleSide;
      readonly transaction: string;
    }
  /** Alt+sürükle: köşe noktadan simetrik kol çekmek. */
  | { readonly kind: "pull"; readonly pointId: Id; readonly transaction: string }
  | { readonly kind: "points"; readonly drag: PointDrag | null };

/**
 * Seçili noktaların görünür kolları: bağlı bir parçası olan taraf ve sıfır olmayan kol.
 * Konumlar çözülmüş katmandan alınır, böylece otomatik kollar da görünür.
 */
function visibleHandles(ctx: ToolContext): HandleRef[] {
  const layer = ctx.resolvedLayer();
  if (!layer) return [];
  const selection = ctx.selection();
  const handles: HandleRef[] = [];
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      const n = contour.points.length;
      if (segmentCount(contour) === 0) continue;
      contour.points.forEach((p, i) => {
        if (!selection.has(p.id)) return;
        const hasPrev = contour.closed || i > 0;
        const hasNext = contour.closed || i < n - 1;
        if (hasPrev && !isZero(p.handleIn)) {
          handles.push({ pointId: p.id, side: "in", tip: add(p, p.handleIn) });
        }
        if (hasNext && !isZero(p.handleOut)) {
          handles.push({ pointId: p.id, side: "out", tip: add(p, p.handleOut) });
        }
      });
    }
  }
  return handles;
}

function handleAt(ctx: ToolContext, e: ToolPointerEvent): HandleRef | null {
  const tolerance = ctx.tolerance(e);
  let best: HandleRef | null = null;
  let bestDistance = Infinity;
  for (const handle of visibleHandles(ctx)) {
    const d = distance(handle.tip, e.point);
    if (d <= tolerance && d < bestDistance) {
      best = handle;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Yalnızca kol ve mod yazılır; konum çözülmüş (canlandırılmış) değer olabileceği için
 * kayıtlı konumun üzerine yazılmamalıdır.
 */
function handlesOf(p: PathPoint): PointPatch {
  return { mode: p.mode, handleIn: p.handleIn, handleOut: p.handleOut };
}

/**
 * Görünen (kemikle dönmüş) kolları kaydedilecek kollara çevirir: kemiğe bağlı noktada kemik
 * dönüşümünün tersinin doğrusal kısmı uygulanır. Bağsız noktada aynen döner.
 */
function storedHandles(ctx: ToolContext, pointId: Id, shown: PathPoint): PointPatch {
  const deform = ctx.resolvedLayer()?.pointDeforms.get(pointId);
  const inverse = deform && invert(deform);
  if (!inverse) return handlesOf(shown);
  const back = (v: Vec2): Vec2 => ({
    x: inverse[0] * v.x + inverse[2] * v.y,
    y: inverse[1] * v.x + inverse[3] * v.y,
  });
  return { mode: shown.mode, handleIn: back(shown.handleIn), handleOut: back(shown.handleOut) };
}

function resolvedPoint(ctx: ToolContext, pointId: Id): PathPoint | null {
  const layer = ctx.resolvedLayer();
  if (!layer) return null;
  const found = findPoint(layer, pointId);
  return found?.contour.points[found.index] ?? null;
}

/**
 * Bezier kollarını düzenler. Seçili noktaların kolları görünür; kol ucunu sürüklemek eğriyi
 * büker (Alt: kolları birbirinden ayır). Alt ile bir noktadan sürüklemek kolsuz noktadan
 * simetrik kol çeker. Noktayı veya çizgiyi sürüklemek taşır.
 */
export function createCurveTool(): Tool {
  let mode: Mode | null = null;
  let hoverHandle: HandleRef | null = null;

  const setHandle = (
    ctx: ToolContext,
    pointId: Id,
    side: HandleSide,
    offset: Vec2,
    breakTangent: boolean,
    transaction: string,
  ) => {
    const layer = ctx.activeLayer();
    const point = resolvedPoint(ctx, pointId);
    if (!layer || !point) return;
    const next = withHandle(point, side, offset, breakTangent);
    ctx.execute(
      updatePoints(
        ctx.doc(),
        layer.id,
        new Map([[pointId, storedHandles(ctx, pointId, next)]]),
        "Edit handle",
      ),
      transaction,
    );
  };

  return {
    id: "curve",
    label: "Curve",
    shortcut: "c",
    cursor: "default",
    hint: "Drag a selected point's handle tip: bend the curve. Alt+drag: break the handles. Alt+drag from a point: pull out a handle. Drag a point: move it.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;

      const handle = handleAt(ctx, e);
      if (handle) {
        mode = { kind: "handle", ...handle, transaction: ctx.beginTransaction() };
        return;
      }

      const hit = ctx.hitTest(e);
      if (hit?.kind === "point" && e.altKey) {
        ctx.setSelection([hit.pointId]);
        mode = { kind: "pull", pointId: hit.pointId, transaction: ctx.beginTransaction() };
        return;
      }
      if (hit) {
        const ids = hitPointIds(layer, hit);
        if (e.shiftKey) {
          const next = new Set(ctx.selection());
          for (const id of ids) next.add(id);
          ctx.setSelection(next);
        } else if (!ids.every((id) => ctx.selection().has(id))) {
          ctx.setSelection(ids);
        }
        mode = { kind: "points", drag: beginPointDrag(ctx, e.point) };
        return;
      }
      if (!e.shiftKey) ctx.setSelection([]);
      mode = null;
    },

    pointerMove(e, ctx) {
      if (!mode) {
        const next = handleAt(ctx, e);
        if (next?.pointId !== hoverHandle?.pointId || next?.side !== hoverHandle?.side) {
          hoverHandle = next;
          ctx.invalidate();
        }
        return;
      }
      if (mode.kind === "points") {
        mode.drag?.update(e.point, e);
        return;
      }
      const point = resolvedPoint(ctx, mode.pointId);
      if (!point) return;
      const offset = sub(e.point, point);
      if (mode.kind === "handle") {
        setHandle(ctx, mode.pointId, mode.side, offset, e.altKey, mode.transaction);
      } else {
        // Çekilen kol "out" kabul edilir; "in" ayna görüntüsü olur.
        const symmetric = { ...point, mode: "symmetric" as const };
        const layer = ctx.activeLayer();
        if (!layer) return;
        const next = withHandle(symmetric, "out", offset);
        ctx.execute(
          updatePoints(
            ctx.doc(),
            layer.id,
            new Map([[point.id, storedHandles(ctx, point.id, next)]]),
            "Pull handle",
          ),
          mode.transaction,
        );
      }
    },

    pointerUp() {
      mode = null;
    },

    pointerLeave(ctx) {
      if (hoverHandle) {
        hoverHandle = null;
        ctx.invalidate();
      }
    },

    overlay(ctx) {
      const layer = ctx.resolvedLayer();
      if (!layer) return {};
      const handles: OverlayHandle[] = visibleHandles(ctx).map((h) => {
        const anchor = resolvedPoint(ctx, h.pointId);
        return {
          anchor: anchor ?? h.tip,
          tip: h.tip,
          hover: h.pointId === hoverHandle?.pointId && h.side === hoverHandle.side,
        };
      });
      return { handles };
    },

    deactivate() {
      mode = null;
      hoverHandle = null;
    },
  };
}
