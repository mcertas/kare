import {
  setPointPositions,
  type Contour,
  type HitResult,
  type Id,
  type PathPoint,
  type Shape,
  type ShapeStyle,
  type VectorLayer,
} from "@kare/core";
import { invert, isZero, transformPoint, type Mat2D, type Rect, type Vec2 } from "@kare/geometry";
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

type ShapeFill = Pick<ShapeStyle, "fillGradient" | "fillTexture">;

/**
 * Bütün noktaları seçili şekillerin gradyan ve dokusunu noktalarla birlikte dönüştüren işlev
 * (koordinatları katmanındır, kendiliğinden gelmezler). Kemikle bükülen şekilde bir şey yapmaz:
 * gradyan bükülmez, noktaların kayıtlı hareketi tek bir dönüşüm değildir. Doku yalnızca kayar.
 */
function followFills(ctx: ToolContext, selection: ReadonlySet<Id>) {
  const deformed = ctx.resolvedLayer()?.pointDeforms;
  const shapes = (ctx.activeLayer()?.shapes ?? []).filter(
    (s) =>
      (s.style.fillGradient ?? s.style.fillTexture) !== undefined &&
      shapePointIds(s).every((id) => selection.has(id) && !deformed?.has(id)),
  );
  return (map: (p: Vec2) => Vec2, shift?: Vec2): ReadonlyMap<Id, ShapeFill> =>
    new Map(
      shapes.map(({ id, style: { fillGradient: g, fillTexture: t } }): [Id, ShapeFill] => [
        id,
        {
          ...(g ? { fillGradient: { ...g, from: map(g.from), to: map(g.to) } } : {}),
          ...(t && shift
            ? { fillTexture: { ...t, x: (t.x ?? 0) + shift.x, y: (t.y ?? 0) + shift.y } }
            : {}),
        },
      ]),
    );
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

  const fills = followFills(ctx, weights ? new Set() : selection);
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
        setPointPositions(
          ctx.doc(),
          layer.id,
          positions,
          ctx.frame(),
          ctx.interpolation(),
          undefined,
          fills((p) => ({ x: p.x + dx, y: p.y + dy }), { x: dx, y: dy }),
        ),
        transaction,
      );
    },
  };
}

/** En küçük ölçek: şekil bir noktaya çökmez (geri açılamazdı) ve ters dönmez. */
const MIN_FACTOR = 0.01;

/** Ölçek çarpanını geçerli aralığa çeker. */
export const scaleAxes = (factor: number) =>
  Number.isFinite(factor) ? Math.max(MIN_FACTOR, factor) : 1;

/** Seçili noktaların (görünen konumlarının) kutusu, katman koordinatında; seçim yoksa `null`. */
export function selectionBounds(
  layer: { readonly shapes: readonly Shape[] },
  selection: ReadonlySet<Id>,
): Rect | null {
  const points = layer.shapes
    .flatMap((s) => s.contours.flatMap((c) => c.points))
    .filter((p) => selection.has(p.id));
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Doğrusal dönüşüm: x' = a·x + c·y, y' = b·x + d·y. */
export type Linear = readonly [a: number, b: number, c: number, d: number];

const linear = ([a, b, c, d]: Linear | Mat2D, v: Vec2): Vec2 => ({
  x: a * v.x + c * v.y,
  y: b * v.x + d * v.y,
});

/** Seçili noktaları döndürme ve ölçekleme (Rotate ve Scale araçları). */
export interface PointTransform {
  /** Seçili noktaların (görünen konumlarının) kutusunun ortası. */
  readonly center: Vec2;
  /** Noktaları başlangıç konumlarından `anchor` çevresinde dönüştürür. */
  update(m: Linear, anchor?: Vec2): void;
}

/**
 * Seçili noktaları dönüştürmeye başlar; güncellemeler tek transaction'da birleşir. Kemiğe bağlı
 * noktalar ve aksiyon farkları sürüklemedeki gibi kayda çevrilir. Elle kıvrılmış noktaların
 * kolları da dönüşür; kollar canlandırılmadığı için konumu anahtara yazılan noktada kalırlar ve
 * kullanıcı uyarılır.
 */
export function beginPointTransform(
  ctx: ToolContext,
  transaction: string = ctx.beginTransaction(),
): PointTransform | null {
  const layer = ctx.resolvedLayer();
  const selection = ctx.selection();
  const bounds = layer && selectionBounds(layer, selection);
  if (!layer || !bounds) return null;
  const origins = layer.shapes
    .flatMap((s) => s.contours.flatMap((c) => c.points))
    .filter((p) => selection.has(p.id));
  // Kollar kayıttan okunur: çözülmüş sahnede kemikle dönmüş hâlleri var.
  const curved = (ctx.activeLayer()?.shapes ?? [])
    .flatMap((s) => s.contours.flatMap((c) => c.points))
    .filter(
      (p) =>
        selection.has(p.id) && p.mode !== "auto" && !(isZero(p.handleIn) && isZero(p.handleOut)),
    );
  const keyed = curved.some(
    (p) => ctx.frame() !== 0 || ctx.doc().animation.points[p.id] !== undefined,
  );
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const fills = followFills(ctx, selection);
  let moved = false;
  return {
    center,
    update(m, anchor = center) {
      const still = m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1;
      if (!moved && still) return;
      if (!moved && keyed) {
        ctx.notify(
          "Curves shaped by hand keep their handles in keys, so this shape may look uneven. To animate it, press Esc and transform the whole layer instead.",
        );
      }
      moved = true;
      const map = (p: Vec2): Vec2 => {
        const d = linear(m, { x: p.x - anchor.x, y: p.y - anchor.y });
        return { x: anchor.x + d.x, y: anchor.y + d.y };
      };
      const positions = new Map<Id, Vec2>();
      for (const o of origins) {
        const shown = map(o);
        const deform = layer.pointDeforms.get(o.id);
        const inverse = deform ? invert(deform) : null;
        const undeformed = inverse ? transformPoint(inverse, shown) : shown;
        const offset = layer.pointOffsets.get(o.id);
        positions.set(
          o.id,
          offset ? { x: undeformed.x - offset.x, y: undeformed.y - offset.y } : undeformed,
        );
      }
      const handles = new Map(
        curved.map((p) => {
          const deform = layer.pointDeforms.get(p.id);
          const inverse = deform ? invert(deform) : null;
          const turn = (v: Vec2) =>
            deform && inverse ? linear(inverse, linear(m, linear(deform, v))) : linear(m, v);
          return [p.id, { handleIn: turn(p.handleIn), handleOut: turn(p.handleOut) }];
        }),
      );
      ctx.execute(
        setPointPositions(
          ctx.doc(),
          layer.id,
          positions,
          ctx.frame(),
          ctx.interpolation(),
          handles,
          fills(map),
        ),
        transaction,
      );
    },
  };
}
