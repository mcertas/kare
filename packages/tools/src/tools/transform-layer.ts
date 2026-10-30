import {
  layerLocalBounds,
  updateLayer,
  type Id,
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

function localBox(layer: Layer): Rect {
  const bounds = layerLocalBounds(layer);
  if (bounds && (bounds.width > 0 || bounds.height > 0)) return bounds;
  const { pivotX, pivotY } = layer.transform;
  const s = EMPTY_BOX_HALF;
  return { x: pivotX - s, y: pivotY - s, width: 2 * s, height: 2 * s };
}

function computeBox(ctx: ToolContext, layer: Layer, pixelSize: number): OverlayLayerBox {
  const m = ctx.worldMatrix(layer.id);
  const corners = rectCorners(localBox(layer)).map((p) => transformPoint(m, p));
  const [tl, tr, br, bl] = corners as [Vec2, Vec2, Vec2, Vec2];
  const topMid = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
  const bottomMid = { x: (bl.x + br.x) / 2, y: (bl.y + br.y) / 2 };
  const up = normalize(sub(topMid, bottomMid));
  const offset = ROTATE_HANDLE_OFFSET_PX * pixelSize;
  const { pivotX, pivotY } = layer.transform;
  return {
    corners,
    rotateHandle: { x: topMid.x + up.x * offset, y: topMid.y + up.y * offset },
    pivot: transformPoint(m, { x: pivotX, y: pivotY }),
  };
}

function angle(from: Vec2, to: Vec2): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/**
 * Etkin katmanı (vektör, grup veya resim) bütün olarak dönüştürür. Kutunun içinden veya
 * dışından sürükle: taşı. Köşe: pivot etrafında orantılı ölçekle. Üstteki yuvarlak tutamaç:
 * pivot etrafında döndür (Shift: 15° adımlar). Artı işareti: pivotu taşı (katman yerinde kalır).
 */
export function createTransformLayerTool(): Tool {
  let drag: Drag | null = null;

  const pick = (box: OverlayLayerBox, e: ToolPointerEvent): DragKind => {
    const tolerance = 8 * e.worldPixelSize;
    const near = (p: Vec2) => distance(p, e.worldPoint) <= tolerance;
    if (near(box.rotateHandle)) return "rotate";
    if (near(box.pivot)) return "pivot";
    if (box.corners.some(near)) return "scale";
    return "move";
  };

  const apply = (ctx: ToolContext, d: Drag, transform: LayerTransform) => {
    ctx.execute(
      updateLayer(ctx.doc(), d.layerId, { transform }, "Katmanı dönüştür"),
      d.transaction,
    );
  };

  return {
    id: "transform-layer",
    label: "Katman dönüştür",
    shortcut: "l",
    cursor: "move",
    showsPoints: false,
    hint: "Etkin katmanı sürükle: taşı. Köşe: ölçekle. Üstteki tutamaç: döndür (Shift: 15°). Artı: pivotu taşı.",

    pointerDown(e, ctx) {
      const layer = ctx.activeNode();
      if (!layer) return;
      const box = computeBox(ctx, layer, ctx.viewPixelSize());
      const parentInverse = invert(ctx.parentMatrix(layer.id));
      const layerInverse = invert(ctx.worldMatrix(layer.id));
      if (!parentInverse || !layerInverse) return;
      drag = {
        kind: pick(box, e),
        layerId: layer.id,
        transaction: ctx.beginTransaction(),
        start: e.worldPoint,
        startTransform: layer.transform,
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
          const delta = linear(drag.parentInverse, sub(p, drag.start));
          apply(ctx, drag, { ...t, x: t.x + delta.x, y: t.y + delta.y });
          break;
        }
        case "rotate": {
          let rotation =
            t.rotation + angle(drag.pivotWorld, p) - angle(drag.pivotWorld, drag.start);
          if (e.shiftKey) rotation = Math.round(rotation / ROTATION_SNAP_DEG) * ROTATION_SNAP_DEG;
          apply(ctx, drag, { ...t, rotation });
          break;
        }
        case "scale": {
          const from = distance(drag.pivotWorld, drag.start);
          if (from === 0) return;
          const factor = distance(drag.pivotWorld, p) / from;
          apply(ctx, drag, { ...t, scaleX: t.scaleX * factor, scaleY: t.scaleY * factor });
          break;
        }
        case "pivot": {
          // Pivot katman koordinatında yeni yerine gider; katmanın görüntüsü değişmesin diye
          // konum (I - RS)(eski pivot - yeni pivot) kadar düzeltilir.
          const pivot = transformPoint(drag.layerInverse, p);
          const old = { x: t.pivotX, y: t.pivotY };
          const diff = sub(old, pivot);
          const rad = (t.rotation * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const rs = {
            x: cos * t.scaleX * diff.x - sin * t.scaleY * diff.y,
            y: sin * t.scaleX * diff.x + cos * t.scaleY * diff.y,
          };
          apply(ctx, drag, {
            ...t,
            pivotX: pivot.x,
            pivotY: pivot.y,
            x: t.x + diff.x - rs.x,
            y: t.y + diff.y - rs.y,
          });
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
