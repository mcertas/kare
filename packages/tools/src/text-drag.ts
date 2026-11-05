import { boxBounds, isLayerEditable, setLayerNote, setLayerValues, type Id } from "@kare/core";
import {
  invert,
  rectContainsPoint,
  rectCorners,
  rectFromPoints,
  sub,
  transformPoint,
  type Mat2D,
  type Rect,
  type Vec2,
} from "@kare/geometry";
import type { ToolContext, ToolPointerEvent } from "./tool";

// Metin ve not katmanlarının Select / Move araçlarıyla seçilmesi ve taşınması. Noktaları
// olmadığı için tıklama kutularına bakılarak yapılır. Metni taşımak katmanın konumunu değiştirir
// (Transform Layer'daki gibi, otomatik anahtar kuralıyla); not canlandırılmaz, yeri değişir.

/** Metin kutusunun çevresindeki tıklama payı, ekran pikseli. */
const TEXT_HIT_PX = 4;

/**
 * Noktanın üstündeki en üstteki görünür, düzenlenebilir metin katmanı. Önce etkin katmana
 * bakılır (üst üste binen metinlerde etkin olan seçili kalsın).
 */
export function hitText(ctx: ToolContext, e: ToolPointerEvent): Id | null {
  const doc = ctx.doc();
  const layers = ctx.scene().layers;
  const active = ctx.activeNode()?.id;
  const candidates = [...layers]
    .reverse()
    .sort((a, b) => (a.id === active ? -1 : b.id === active ? 1 : 0));
  for (const layer of candidates) {
    const b = layer.kind === "vector" && layer.visible ? boxBounds(layer) : null;
    if (!b) continue;
    if (!isLayerEditable(doc, layer.id)) continue;
    const inverse = invert(layer.matrix);
    if (!inverse) continue;
    const local = transformPoint(inverse, e.worldPoint);
    const pad = TEXT_HIT_PX * e.worldPixelSize * Math.hypot(inverse[0], inverse[1]);
    const padded: Rect = {
      x: b.x - pad,
      y: b.y - pad,
      width: b.width + 2 * pad,
      height: b.height + 2 * pad,
    };
    if (rectContainsPoint(padded, local)) return layer.id;
  }
  return null;
}

/** Seçili (etkin) metnin dünya koordinatındaki kutusu; araçların çerçevesi için. */
export function activeTextRect(ctx: ToolContext): Rect | null {
  const layer = ctx.activeNode();
  const resolved = layer && ctx.resolvedNode(layer.id);
  const bounds = resolved?.kind === "vector" ? boxBounds(resolved) : null;
  if (!resolved || !bounds) return null;
  const corners = rectCorners(bounds).map((p) => transformPoint(resolved.matrix, p));
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return rectFromPoints(
    { x: Math.min(...xs), y: Math.min(...ys) },
    { x: Math.max(...xs), y: Math.max(...ys) },
  );
}

export interface TextDrag {
  update(e: ToolPointerEvent): void;
}

const linear = (m: Mat2D, v: Vec2): Vec2 => ({
  x: m[0] * v.x + m[2] * v.y,
  y: m[1] * v.x + m[3] * v.y,
});

/**
 * Metin katmanını taşıma: sürükleme dünya koordinatından üst katmanın koordinatına çevrilip
 * katmanın konumuna eklenir. Tek undo adımı.
 */
export function beginTextDrag(ctx: ToolContext, layerId: Id, e: ToolPointerEvent): TextDrag | null {
  const resolved = ctx.resolvedNode(layerId);
  const parentInverse = invert(ctx.parentMatrix(layerId));
  if (!resolved || !parentInverse) return null;
  const start = e.worldPoint;
  const startTransform = resolved.transform;
  const transaction = ctx.beginTransaction();
  const note = resolved.kind === "vector" ? resolved.note : null;
  const layerInverse = invert(resolved.matrix);
  if (note && layerInverse) {
    // Not: yeri katman koordinatında değişir, anahtar oluşmaz (pivot notu izler).
    return {
      update(move) {
        const delta = linear(layerInverse, ctx.snapDelta(sub(move.worldPoint, start), move));
        if (delta.x === 0 && delta.y === 0) return;
        ctx.execute(
          setLayerNote(
            ctx.doc(),
            layerId,
            { x: note.x + delta.x, y: note.y + delta.y },
            "Move note",
          ),
          transaction,
        );
      },
    };
  }
  return {
    update(move) {
      const delta = linear(parentInverse, ctx.snapDelta(sub(move.worldPoint, start), move));
      if (delta.x === 0 && delta.y === 0) return;
      ctx.execute(
        setLayerValues(
          ctx.doc(),
          layerId,
          { x: startTransform.x + delta.x, y: startTransform.y + delta.y },
          ctx.frame(),
          "Move text",
          ctx.interpolation(),
        ),
        transaction,
      );
    },
  };
}
