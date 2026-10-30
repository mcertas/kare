import {
  setPointPositions,
  type HitResult,
  type Id,
  type PathPoint,
  type Shape,
  type VectorLayer,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { ToolContext } from "./tool";

export function findPoint(layer: VectorLayer, pointId: Id): { shape: Shape; index: number } | null {
  for (const shape of layer.shapes) {
    const index = shape.points.findIndex((p) => p.id === pointId);
    if (index !== -1) return { shape, index };
  }
  return null;
}

/** Hit sonucunun kapsadığı noktalar: bir nokta ya da bir çizginin iki ucu. */
export function hitPointIds(layer: VectorLayer, hit: HitResult): Id[] {
  if (hit.kind === "point") return [hit.pointId];
  const shape = layer.shapes.find((s) => s.id === hit.shapeId);
  if (!shape) return [];
  const a = shape.points[hit.index];
  const b = shape.points[(hit.index + 1) % shape.points.length];
  return a && b ? [a.id, b.id] : [];
}

export function allPointIds(layer: VectorLayer): Id[] {
  return layer.shapes.flatMap((s) => s.points.map((p) => p.id));
}

/** Çizime devam edilebilecek durum: seçili tek nokta, açık bir şeklin ucundaysa. */
export interface DrawingEnd {
  readonly shape: Shape;
  readonly end: "start" | "end";
  /** Yeni noktanın bağlanacağı uç. */
  readonly from: PathPoint;
  /** Diğer uç; buna tıklamak şekli kapatır. */
  readonly other: PathPoint;
}

export function drawingEnd(layer: VectorLayer, selection: ReadonlySet<Id>): DrawingEnd | null {
  if (selection.size !== 1) return null;
  const [id] = selection;
  const found = id === undefined ? null : findPoint(layer, id);
  if (!found || found.shape.closed) return null;

  const { shape, index } = found;
  const first = shape.points[0];
  const last = shape.points.at(-1);
  if (!first || !last) return null;
  if (index === shape.points.length - 1) return { shape, end: "end", from: last, other: first };
  if (index === 0) return { shape, end: "start", from: first, other: last };
  return null;
}

export interface PointDrag {
  update(point: Vec2): void;
}

/**
 * Seçili noktaları sürüklemeye başlar. Tüm güncellemeler tek transaction'da birleşir;
 * fare hiç kımıldamazsa geçmişe boş adım eklenmez.
 */
export function beginPointDrag(
  ctx: ToolContext,
  start: Vec2,
  transaction: string = ctx.beginTransaction(),
): PointDrag | null {
  const layer = ctx.activeLayer();
  const selection = ctx.selection();
  if (!layer || selection.size === 0) return null;

  const origins = new Map<Id, Vec2>();
  for (const shape of layer.shapes) {
    for (const p of shape.points) if (selection.has(p.id)) origins.set(p.id, { x: p.x, y: p.y });
  }
  if (origins.size === 0) return null;

  let moved = false;
  return {
    update(point) {
      const dx = point.x - start.x;
      const dy = point.y - start.y;
      if (!moved && dx === 0 && dy === 0) return;
      moved = true;
      const positions = new Map<Id, Vec2>();
      for (const [id, o] of origins) positions.set(id, { x: o.x + dx, y: o.y + dy });
      ctx.execute(setPointPositions(ctx.doc(), layer.id, positions), transaction);
    },
  };
}
