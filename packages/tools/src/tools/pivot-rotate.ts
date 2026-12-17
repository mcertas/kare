import { isLayerTransformAnimated, setLayerValues, updateLayer, type Id } from "@kare/core";
import { invert, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import { beginPointTransform, hitPointIds, type PointTransform } from "../points";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";
import { angle, computeBox, pivotTransform } from "./transform-layer";

// Pivot ve Rotate araçları (v2.0). Pivot: tıklanan yere etkin katmanın pivotunu taşır (katman
// yerinde kalır). Rotate: seçili noktaları merkezleri etrafında döndürür; seçim yoksa tıklanan
// şekli seçer, o da yoksa etkin katmanı pivotu etrafında döndürür.

const ROTATION_SNAP_DEG = 15;

/** Etkin katmanın pivotunu taşır. */
export function createPivotTool(): Tool {
  let drag: { layerId: Id; transaction: string; layerInverse: Mat2D } | null = null;

  const place = (ctx: ToolContext, e: ToolPointerEvent) => {
    if (!drag) return;
    const layer = ctx.activeNode();
    if (!layer || layer.id !== drag.layerId) return;
    const transform = pivotTransform(
      layer.transform,
      transformPoint(drag.layerInverse, e.worldPoint),
    );
    ctx.execute(
      updateLayer(ctx.doc(), drag.layerId, { transform, customPivot: true }, "Move pivot"),
      drag.transaction,
    );
  };

  return {
    id: "pivot",
    label: "Pivot",
    shortcut: "1",
    cursor: "crosshair",
    showsPoints: false,
    hint: "Click or drag to place the active layer's pivot, the center it turns and scales around. The layer stays where it is. Center pivot (layer settings) puts it back in the middle.",

    pointerDown(e, ctx) {
      const layer = ctx.activeNode();
      if (!layer) return;
      if (isLayerTransformAnimated(ctx.doc(), layer.id)) {
        ctx.notify("The pivot of an animated layer can't be moved; set it before animating.");
        return;
      }
      const layerInverse = invert(ctx.worldMatrix(layer.id));
      if (!layerInverse) return;
      drag = { layerId: layer.id, transaction: ctx.beginTransaction(), layerInverse };
      place(ctx, e);
    },

    pointerMove(e, ctx) {
      place(ctx, e);
    },

    pointerUp() {
      drag = null;
    },

    overlay(ctx) {
      const layer = ctx.activeNode();
      return layer ? { layerBox: computeBox(ctx, layer, ctx.viewPixelSize()) } : {};
    },

    deactivate() {
      drag = null;
    },
  };
}

interface LayerTurn {
  readonly layerId: Id;
  readonly transaction: string;
  readonly pivot: Vec2;
  readonly start: Vec2;
  readonly rotation: number;
}

/** Seçili noktaları (yoksa katmanı) döndürür. */
export function createRotateTool(): Tool {
  let points: { rotate: PointTransform; start: Vec2; centerWorld: Vec2 } | null = null;
  let turn: LayerTurn | null = null;

  const snap = (deg: number, e: ToolPointerEvent) =>
    e.shiftKey ? Math.round(deg / ROTATION_SNAP_DEG) * ROTATION_SNAP_DEG : deg;

  return {
    id: "rotate",
    label: "Rotate",
    shortcut: "2",
    cursor: "grab",
    hint: "Drag to rotate the selected points around their center (Shift: 15° steps). With nothing selected, click a shape to select it, or drag elsewhere to rotate the active layer around its pivot.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (layer && ctx.selection().size === 0) {
        const hit = ctx.hitTest(e);
        if (hit) ctx.setSelection(hitPointIds(layer, hit));
      }
      const rotate = ctx.selection().size > 0 ? beginPointTransform(ctx) : null;
      if (rotate) {
        const m = ctx.resolvedLayer()?.matrix;
        const centerWorld = m ? transformPoint(m, rotate.center) : rotate.center;
        points = { rotate, start: e.worldPoint, centerWorld };
        return;
      }
      // Seçim yok: katman pivotu etrafında döner.
      const node = ctx.activeNode();
      const resolved = node && ctx.resolvedNode(node.id);
      if (!node || !resolved) return;
      const box = computeBox(ctx, node, ctx.viewPixelSize());
      turn = {
        layerId: node.id,
        transaction: ctx.beginTransaction(),
        pivot: box.pivot,
        start: e.worldPoint,
        rotation: resolved.transform.rotation,
      };
    },

    pointerMove(e, ctx) {
      if (points) {
        const deg = snap(
          angle(points.centerWorld, e.worldPoint) - angle(points.centerWorld, points.start),
          e,
        );
        // Katman aynalanmışsa (negatif ölçek) yerel açı ters yöne döner.
        const m = ctx.resolvedLayer()?.matrix;
        const mirrored = m ? m[0] * m[3] - m[1] * m[2] < 0 : false;
        const rad = ((mirrored ? -deg : deg) * Math.PI) / 180;
        const [cos, sin] = [Math.cos(rad), Math.sin(rad)];
        points.rotate.update([cos, sin, -sin, cos]);
        return;
      }
      if (turn) {
        const delta = snap(angle(turn.pivot, e.worldPoint) - angle(turn.pivot, turn.start), e);
        ctx.execute(
          setLayerValues(
            ctx.doc(),
            turn.layerId,
            { rotation: turn.rotation + delta },
            ctx.frame(),
            "Rotate layer",
            ctx.interpolation(),
          ),
          turn.transaction,
        );
      }
    },

    pointerUp() {
      points = null;
      turn = null;
    },

    overlay(ctx) {
      // Seçim yokken katmanın kutusu ve pivotu (dönme merkezi) görünür.
      if (points) return {};
      const node = ctx.activeNode();
      return node && ctx.selection().size === 0
        ? { layerBox: computeBox(ctx, node, ctx.viewPixelSize()) }
        : {};
    },

    deactivate() {
      points = null;
      turn = null;
    },
  };
}
