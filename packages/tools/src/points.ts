import {
  setPointPositions,
  type Contour,
  type HitResult,
  type Id,
  type PathPoint,
  type Shape,
  type VectorLayer,
} from "@kare/core";
import { invert, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import type { ToolContext } from "./tool";

export interface PointLocation {
  readonly shape: Shape;
  readonly contour: Contour;
  readonly index: number;
}

export function findPoint(
  layer: { readonly shapes: readonly Shape[] },
  pointId: Id,
): PointLocation | null {
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      const index = contour.points.findIndex((p) => p.id === pointId);
      if (index !== -1) return { shape, contour, index };
    }
  }
  return null;
}

export function shapePointIds(shape: Shape): Id[] {
  return shape.contours.flatMap((c) => c.points.map((p) => p.id));
}

export function allPointIds(layer: VectorLayer): Id[] {
  return layer.shapes.flatMap(shapePointIds);
}

/** Hit sonucunun kapsadığı noktalar: bir nokta, bir çizginin iki ucu ya da şeklin tümü. */
export function hitPointIds(layer: VectorLayer, hit: HitResult): Id[] {
  if (hit.kind === "point") return [hit.pointId];
  const shape = layer.shapes.find((s) => s.id === hit.shapeId);
  if (!shape) return [];
  if (hit.kind === "fill") return shapePointIds(shape);
  const contour = shape.contours.find((c) => c.id === hit.contourId);
  const a = contour?.points[hit.index];
  const b = contour?.points[(hit.index + 1) % contour.points.length];
  return a && b ? [a.id, b.id] : [];
}

/** Seçili noktalardan en az birini içeren şekiller, katmandaki sırayla. */
export function selectedShapes(layer: VectorLayer, selection: ReadonlySet<Id>): Shape[] {
  return layer.shapes.filter((s) =>
    s.contours.some((c) => c.points.some((p) => selection.has(p.id))),
  );
}

/** Çizime devam edilebilecek durum: seçili tek nokta, açık bir konturun ucundaysa. */
export interface DrawingEnd {
  readonly shape: Shape;
  readonly contour: Contour;
  readonly end: "start" | "end";
  /** Yeni noktanın bağlanacağı uç. */
  readonly from: PathPoint;
  /** Diğer uç; buna tıklamak konturu kapatır. */
  readonly other: PathPoint;
}

export function drawingEnd(
  layer: { readonly shapes: readonly Shape[] },
  selection: ReadonlySet<Id>,
): DrawingEnd | null {
  if (selection.size !== 1) return null;
  const [id] = selection;
  const found = id === undefined ? null : findPoint(layer, id);
  if (!found || found.contour.closed) return null;

  const { shape, contour, index } = found;
  const first = contour.points[0];
  const last = contour.points.at(-1);
  if (!first || !last) return null;
  if (index === contour.points.length - 1) {
    return { shape, contour, end: "end", from: last, other: first };
  }
  if (index === 0) return { shape, contour, end: "start", from: first, other: last };
  return null;
}

export interface PointDrag {
  /**
   * Sürüklemeyi `point`'e taşır. `e` verilirse ızgaraya yapıştırılır (snap açıksa; Alt
   * basılıyken değil): imlece en yakın seçili nokta ızgaraya oturur, diğerleri onunla kayar.
   */
  update(point: Vec2, e?: { readonly altKey: boolean }): void;
}

/**
 * Seçili noktaları sürüklemeye başlar. Tüm güncellemeler tek transaction'da birleşir;
 * fare hiç kımıldamazsa geçmişe boş adım eklenmez. `weights` verilirse seçim yerine o noktalar,
 * her biri kendi oranıyla (0–1) taşınır (mıknatıs); o zaman ızgaraya yapıştırılmaz.
 */
export function beginPointDrag(
  ctx: ToolContext,
  start: Vec2,
  transaction: string = ctx.beginTransaction(),
  weights?: ReadonlyMap<Id, number>,
): PointDrag | null {
  // Başlangıç konumları geçerli karedeki (canlandırılmış) konumlardır.
  const layer = ctx.resolvedLayer();
  const selection: ReadonlySet<Id> = weights ? new Set(weights.keys()) : ctx.selection();
  if (!layer || selection.size === 0) return null;

  // Kemiğe bağlı noktalar ekranda kemikle taşınmış görünür; sürüklenen görünen konum,
  // kaydedilmeden önce kemik dönüşümünün tersiyle kayıtlı konuma çevrilir.
  const inverses = new Map<Id, Mat2D>();
  for (const [id, m] of layer.pointDeforms) {
    const inverse = selection.has(id) ? invert(m) : null;
    if (inverse) inverses.set(id, inverse);
  }
  const origins = new Map<Id, Vec2>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const p of contour.points) {
        if (selection.has(p.id)) origins.set(p.id, { x: p.x, y: p.y });
      }
    }
  }
  if (origins.size === 0) return null;

  // Izgaraya oturacak nokta: tutulan yere en yakın seçili nokta (görünen konumuyla).
  let anchor: Vec2 | null = null;
  for (const o of origins.values()) {
    if (
      !anchor ||
      Math.hypot(o.x - start.x, o.y - start.y) < Math.hypot(anchor.x - start.x, anchor.y - start.y)
    ) {
      anchor = o;
    }
  }

  let moved = false;
  return {
    update(point, e) {
      let dx = point.x - start.x;
      let dy = point.y - start.y;
      if (e && anchor && !weights) {
        const snapped = ctx.snap({ x: anchor.x + dx, y: anchor.y + dy }, e);
        dx = snapped.x - anchor.x;
        dy = snapped.y - anchor.y;
      }
      if (!moved && dx === 0 && dy === 0) return;
      moved = true;
      const positions = new Map<Id, Vec2>();
      for (const [id, o] of origins) {
        const w = weights?.get(id) ?? 1;
        const shown = { x: o.x + dx * w, y: o.y + dy * w };
        const inverse = inverses.get(id);
        const undeformed = inverse ? transformPoint(inverse, shown) : shown;
        // Aksiyonların eklediği fark kayda yazılmaz.
        const offset = layer.pointOffsets.get(id);
        positions.set(
          id,
          offset ? { x: undeformed.x - offset.x, y: undeformed.y - offset.y } : undeformed,
        );
      }
      ctx.execute(
        setPointPositions(ctx.doc(), layer.id, positions, ctx.frame(), ctx.interpolation()),
        transaction,
      );
    },
  };
}

/** Seçili noktaları döndürme (v2.0, Rotate aracı). */
export interface PointRotate {
  /** Dönmenin merkezi: seçili noktaların (görünen konumlarının) kutusunun ortası. */
  readonly center: Vec2;
  /** Noktaları başlangıç konumlarından `radians` kadar döndürür. */
  update(radians: number): void;
}

/**
 * Seçili noktaları merkezleri etrafında döndürmeye başlar; güncellemeler tek transaction'da
 * birleşir. Kemiğe bağlı noktalar ve aksiyon farkları sürüklemedeki gibi kayda çevrilir.
 */
export function beginPointRotate(
  ctx: ToolContext,
  transaction: string = ctx.beginTransaction(),
): PointRotate | null {
  const layer = ctx.resolvedLayer();
  const selection = ctx.selection();
  if (!layer || selection.size === 0) return null;
  const origins = new Map<Id, Vec2>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const p of contour.points) {
        if (selection.has(p.id)) origins.set(p.id, { x: p.x, y: p.y });
      }
    }
  }
  if (origins.size === 0) return null;
  const xs = [...origins.values()].map((p) => p.x);
  const ys = [...origins.values()].map((p) => p.y);
  const center = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  let moved = false;
  return {
    center,
    update(radians) {
      if (!moved && radians === 0) return;
      moved = true;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      const positions = new Map<Id, Vec2>();
      for (const [id, o] of origins) {
        const dx = o.x - center.x;
        const dy = o.y - center.y;
        const shown = { x: center.x + cos * dx - sin * dy, y: center.y + sin * dx + cos * dy };
        const deform = layer.pointDeforms.get(id);
        const inverse = deform ? invert(deform) : null;
        const undeformed = inverse ? transformPoint(inverse, shown) : shown;
        const offset = layer.pointOffsets.get(id);
        positions.set(
          id,
          offset ? { x: undeformed.x - offset.x, y: undeformed.y - offset.y } : undeformed,
        );
      }
      ctx.execute(
        setPointPositions(ctx.doc(), layer.id, positions, ctx.frame(), ctx.interpolation()),
        transaction,
      );
    },
  };
}
