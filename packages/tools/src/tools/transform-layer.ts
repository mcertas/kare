import {
  isLayerTransformAnimated,
  layerLocalBounds,
  setLayerValues,
  updateLayer,
  type Id,
  type LayerValues,
  type Layer,
  type LayerTransform,
  type OverlayLayerBox,
} from "@kare/core";
import {
  distance,
  invert,
  normalize,
  rectCorners,
  sub,
  transformPoint,
  type Mat2D,
  type Rect,
  type Vec2,
} from "@kare/geometry";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Döndürme tutamacının kutunun üst kenarından uzaklığı, ekran pikseli. */
const ROTATE_HANDLE_OFFSET_PX = 28;
/** Boş katmanda gösterilen kutunun yarı boyutu, katman birimi. */
const EMPTY_BOX_HALF = 20;
const ROTATION_SNAP_DEG = 15;

type DragKind = "move" | "rotate" | "scale" | "pivot";

interface Drag {
  readonly kind: DragKind;
  readonly layerId: Id;
  readonly transaction: string;
  readonly start: Vec2;
  readonly startTransform: LayerTransform;
  /** Sürükleme başındaki pivotun dünya konumu. */
  readonly pivotWorld: Vec2;
  /** Üst katmanların dünya matrisinin tersi; dünya hareketini üst koordinata çevirir. */
  readonly parentInverse: Mat2D;
  /** Katmanın sürükleme başındaki dünya matrisinin tersi (pivot taşıma için). */
  readonly layerInverse: Mat2D;
}

function linear(m: Mat2D, v: Vec2): Vec2 {
  const [a, b, c, d] = m;
  return { x: a * v.x + c * v.y, y: b * v.x + d * v.y };
}

export function localBox(ctx: ToolContext, layer: Layer): Rect {
  // Vektör katmanın kutusu geçerli karedeki (canlandırılmış) noktalardan hesaplanır.
  const resolved = ctx.resolvedNode(layer.id);
  const current =
    layer.type === "vector" && resolved?.kind === "vector"
      ? { ...layer, shapes: resolved.shapes }
      : layer;
  const bounds = layerLocalBounds(current, ctx.doc().symbols);
  if (bounds && (bounds.width > 0 || bounds.height > 0)) return bounds;
  const { pivotX, pivotY } = layer.transform;
  const s = EMPTY_BOX_HALF;
  return { x: pivotX - s, y: pivotY - s, width: 2 * s, height: 2 * s };
}

export function computeBox(
  ctx: ToolContext,
  layer: Layer,
  pixelSize: number,
): OverlayLayerBox & { readonly rotateHandle: Vec2 } {
  const m = ctx.worldMatrix(layer.id);
  const corners = rectCorners(localBox(ctx, layer)).map((p) => transformPoint(m, p));
  const [tl, tr, br, bl] = corners as [Vec2, Vec2, Vec2, Vec2];
  const topMid = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
  const bottomMid = { x: (bl.x + br.x) / 2, y: (bl.y + br.y) / 2 };
  // Yüksekliği olmayan kutuda (düz çizgi) yukarı yön üst kenara dik alınır; tutamaç pivotun
  // üstüne düşmesin.
  const tall = distance(topMid, bottomMid) > 1e-9;
  const edge = normalize(sub(tr, tl));
  const up = tall
    ? normalize(sub(topMid, bottomMid))
    : distance(tr, tl) > 1e-9
      ? { x: edge.y, y: -edge.x }
      : { x: 0, y: -1 };
  const offset = ROTATE_HANDLE_OFFSET_PX * pixelSize;
  const { pivotX, pivotY } = layer.transform;
  return {
    corners,
    rotateHandle: { x: topMid.x + up.x * offset, y: topMid.y + up.y * offset },
    pivot: transformPoint(m, { x: pivotX, y: pivotY }),
  };
}

/**
 * Pivotu katman koordinatında `pivot`a taşıyan dönüşüm; katmanın görüntüsü değişmesin diye konum
 * (I - RS)(eski pivot - yeni pivot) kadar düzeltilir.
 */
export function pivotTransform(t: LayerTransform, pivot: Vec2): LayerTransform {
  const diff = sub({ x: t.pivotX, y: t.pivotY }, pivot);
  const rad = (t.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rs = {
    x: cos * t.scaleX * diff.x - sin * t.scaleY * diff.y,
    y: sin * t.scaleX * diff.x + cos * t.scaleY * diff.y,
  };
  return {
    ...t,
    pivotX: pivot.x,
    pivotY: pivot.y,
    x: t.x + diff.x - rs.x,
    y: t.y + diff.y - rs.y,
  };
}

export function angle(from: Vec2, to: Vec2): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/**
 * Etkin katmanı (vektör, grup veya resim) bütün olarak dönüştürür. Kutunun içinden veya
 * dışından sürükle: taşı. Köşe: pivot etrafında orantılı ölçekle. Üstteki yuvarlak tutamaç:
 * pivot etrafında döndür (Shift: 15° adımlar). Artı işareti: pivotu taşı (katman yerinde kalır).
 */
export function createTransformLayerTool(): Tool {
  let drag: Drag | null = null;

  const pick = (box: ReturnType<typeof computeBox>, e: ToolPointerEvent): DragKind => {
    const tolerance = 8 * e.worldPixelSize;
    const near = (p: Vec2) => distance(p, e.worldPoint) <= tolerance;
    if (near(box.rotateHandle)) return "rotate";
    if (near(box.pivot)) return "pivot";
    if (box.corners.some(near)) return "scale";
    return "move";
  };

  /** Konum, açı ve ölçek geçerli kareye yazılır (otomatik anahtar). */
  const apply = (ctx: ToolContext, d: Drag, values: LayerValues) => {
    ctx.execute(
      setLayerValues(
        ctx.doc(),
        d.layerId,
        values,
        ctx.frame(),
        "Transform layer",
        ctx.interpolation(),
      ),
      d.transaction,
    );
  };

  return {
    id: "transform-layer",
    label: "Transform Layer",
    shortcut: "l",
    cursor: "move",
    showsPoints: false,
    hint: "Drag the active layer: move. Corner: scale. Top handle: rotate (Shift: 15°). Plus: move the pivot.",

    pointerDown(e, ctx) {
      const layer = ctx.activeNode();
      const resolved = layer && ctx.resolvedNode(layer.id);
      if (!layer || !resolved) return;
      const box = computeBox(ctx, layer, ctx.viewPixelSize());
      const parentInverse = invert(ctx.parentMatrix(layer.id));
      const layerInverse = invert(ctx.worldMatrix(layer.id));
      if (!parentInverse || !layerInverse) return;
      const kind = pick(box, e);
      // Canlandırılmış katmanda pivotu taşımak her karede farklı düzeltme gerektirir;
      // desteklenmiyor (pivot canlandırılmadan önce ayarlanmalı).
      if (kind === "pivot" && isLayerTransformAnimated(ctx.doc(), layer.id)) return;
      drag = {
        kind,
        layerId: layer.id,
        transaction: ctx.beginTransaction(),
        start: e.worldPoint,
        // Geçerli karedeki (canlandırılmış) dönüşümden başla.
        startTransform: resolved.transform,
        pivotWorld: box.pivot,
        parentInverse,
        layerInverse,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) return;
      const t = drag.startTransform;
      const p = e.worldPoint;

      switch (drag.kind) {
        case "move": {
          // Izgara açıksa taşıma ızgara adımlarıyla (dünya koordinatında) yapılır.
          const delta = linear(drag.parentInverse, ctx.snapDelta(sub(p, drag.start), e));
          apply(ctx, drag, { x: t.x + delta.x, y: t.y + delta.y });
          break;
        }
        case "rotate": {
          let rotation =
            t.rotation + angle(drag.pivotWorld, p) - angle(drag.pivotWorld, drag.start);
          if (e.shiftKey) rotation = Math.round(rotation / ROTATION_SNAP_DEG) * ROTATION_SNAP_DEG;
          apply(ctx, drag, { rotation });
          break;
        }
        case "scale": {
          const from = distance(drag.pivotWorld, drag.start);
          if (from === 0) return;
          const factor = distance(drag.pivotWorld, p) / from;
          apply(ctx, drag, { scaleX: t.scaleX * factor, scaleY: t.scaleY * factor });
          break;
        }
        case "pivot": {
          // Pivot katman koordinatında yeni yerine gider; katman yerinde kalır.
          // Katman canlandırılmamış (pointerDown'da denetlendi): kayıtlı dönüşüm değişir.
          const transform = pivotTransform(t, transformPoint(drag.layerInverse, p));
          ctx.execute(
            updateLayer(ctx.doc(), drag.layerId, { transform, customPivot: true }, "Move pivot"),
            drag.transaction,
          );
          break;
        }
      }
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
