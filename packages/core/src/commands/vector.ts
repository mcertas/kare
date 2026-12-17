import { cubicAt, lerp, splitCubic, sub, type Vec2 } from "@kare/geometry";
import type { Command } from "../command";
import {
  createPoint,
  NO_COLOR,
  type AnimatableStyleProperty,
  type Channel,
  type Contour,
  type KareDocument,
  type PathPoint,
  type Shape,
  type ShapeStyle,
} from "../document";
import { autoKey, withChannel } from "../animation";
import { createId, type Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { keyPointPositions, patchDocument } from "./animation";
import { rigOf } from "./bones";
import { isStraight, resolveAutoHandles, segmentCount, segmentCubic, segmentEnds } from "../path";

type ShapeList = readonly Shape[];

/**
 * Bir katmanın şekil listesini değiştiren komut. Önceki ve sonraki listeyi oluşturulurken
 * yakalar; geçmiş doğrusal olduğu için `apply`/`revert` her zaman aynı duruma uygulanır.
 * Değiştirilmeyen şekiller aynı nesne olarak kalır (yapısal paylaşım).
 */
function editShapes(
  doc: KareDocument,
  layerId: Id,
  label: string,
  edit: (shapes: ShapeList) => ShapeList,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  const before = layer.shapes;
  const after = edit(before);

  const withShapes =
    (shapes: ShapeList) =>
    (d: KareDocument): KareDocument => ({
      ...d,
      layers: mapLayer(d.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    });

  return { label, apply: withShapes(after), revert: withShapes(before) };
}

/** Yalnızca belirtilen konturu değiştirir; diğer şekil ve konturlar aynı nesne kalır. */
function mapContour(shapes: ShapeList, contourId: Id, edit: (c: Contour) => Contour): ShapeList {
  return shapes.map((s) =>
    s.contours.some((c) => c.id === contourId)
      ? { ...s, contours: s.contours.map((c) => (c.id === contourId ? edit(c) : c)) }
      : s,
  );
}

/** Noktaları kimliğe göre değiştirir; içinde değişen nokta olmayan şekillere dokunmaz. */
function mapPoints(shapes: ShapeList, edit: (p: PathPoint) => PathPoint | undefined): ShapeList {
  return shapes.map((s) => {
    let changed = false;
    const contours = s.contours.map((c) => {
      if (!c.points.some((p) => edit(p) !== undefined)) return c;
      changed = true;
      return { ...c, points: c.points.map((p) => edit(p) ?? p) };
    });
    return changed ? { ...s, contours } : s;
  });
}

function insertAt<T>(items: readonly T[], index: number, item: T): T[] {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

function findContour(shapes: ShapeList, contourId: Id): Contour | undefined {
  for (const s of shapes) {
    const contour = s.contours.find((c) => c.id === contourId);
    if (contour) return contour;
  }
  return undefined;
}

export function addShape(doc: KareDocument, layerId: Id, shape: Shape): Command {
  return editShapes(doc, layerId, "Add shape", (shapes) => [...shapes, shape]);
}

/** `index` konumuna nokta ekler; sona eklemek için `points.length`, başa eklemek için 0. */
export function insertPoint(
  doc: KareDocument,
  layerId: Id,
  contourId: Id,
  index: number,
  point: PathPoint,
): Command {
  return editShapes(doc, layerId, "Add point", (shapes) =>
    mapContour(shapes, contourId, (c) => ({ ...c, points: insertAt(c.points, index, point) })),
  );
}

/**
 * `index` parçasını `t` noktasından böler ve araya `pointId` kimlikli nokta ekler. Eğri
 * parçada komşu kollar de Casteljau ile ayarlanır, böylece şeklin görüntüsü değişmez.
 * Düz parçada `t` doğrusal konumdur ve yeni nokta kolsuzdur.
 */
export function splitSegment(
  doc: KareDocument,
  layerId: Id,
  contourId: Id,
  index: number,
  t: number,
  pointId: Id,
): Command {
  return editShapes(doc, layerId, "Add point", (shapes) =>
    mapContour(shapes, contourId, (contour) => {
      const resolved = segmentEnds(resolveAutoHandles(contour), index);
      const original = segmentEnds(contour, index);
      if (!resolved || !original) return contour;
      const { a, b } = resolved;

      if (isStraight(a, b)) {
        const at = lerp(a, b, t);
        const point = createPoint(at.x, at.y, pointId);
        return { ...contour, points: insertAt(contour.points, index + 1, point) };
      }

      const [left, right] = splitCubic(segmentCubic(a, b), t);
      const mid = left[3];
      const point: PathPoint = {
        id: pointId,
        x: mid.x,
        y: mid.y,
        mode: a.mode === "auto" && b.mode === "auto" ? "auto" : "smooth",
        handleIn: sub(left[2], mid),
        handleOut: sub(right[1], mid),
      };
      // Otomatik noktaların kolları zaten yeniden hesaplanacak; onlara dokunma.
      const points = contour.points.map((p) => {
        if (p.id === original.a.id && p.mode !== "auto")
          return { ...p, handleOut: sub(left[1], a) };
        if (p.id === original.b.id && p.mode !== "auto")
          return { ...p, handleIn: sub(right[2], b) };
        return p;
      });
      return { ...contour, points: insertAt(points, index + 1, point) };
    }),
  );
}

/**
 * Fırçanın altındaki seyrek kenarlara nokta ekler (Liquify, v2.24): `center` çevresinde
 * `radius` içinden geçen ve `spacing`'den uzun her kenar, şekil değişmeden `spacing`'den kısa
 * parçalara bölünür. Böylece az noktalı bir şekil (4 noktalı daire) fırçayla yumuşakça bükülür.
 * Yalnızca iki ucu da sabit (anahtarsız) ve kemiğe tek tek bağlı olmayan kenarlar bölünür:
 * yeni nokta anahtarsız ve bağsız olacağından ötekilerde başka karelerde şekil bozulurdu.
 * Konumlar katmanın kayıtlı koordinatındadır. Bölünecek kenar yoksa `null`.
 */
export function refineUnderBrush(
  doc: KareDocument,
  layerId: Id,
  center: Vec2,
  radius: number,
  spacing: number,
  maxPoints = 64,
): Command | null {
  if (!(radius > 0) || !(spacing > 0)) return null;
  const shapes = vectorShapes(doc, layerId);
  const rig = rigOf(doc, layerId);
  const pinned = (id: Id) =>
    doc.animation.points[id] !== undefined ||
    rig?.pointBindings?.[id] !== undefined ||
    rig?.pointWeights?.[id] !== undefined;
  const splits: { contourId: Id; index: number; pieces: number }[] = [];
  let budget = maxPoints;
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      const resolved = resolveAutoHandles(contour);
      const count = segmentCount(resolved);
      for (let index = 0; index < count && budget > 0; index++) {
        const ends = segmentEnds(resolved, index);
        if (!ends || pinned(ends.a.id) || pinned(ends.b.id)) continue;
        const cubic = segmentCubic(ends.a, ends.b);
        // Kaba eleme: eğri kontrol noktalarının kutusunun içindedir.
        const xs = cubic.map((q) => q.x);
        const ys = cubic.map((q) => q.y);
        const dx = Math.max(Math.min(...xs) - center.x, 0, center.x - Math.max(...xs));
        const dy = Math.max(Math.min(...ys) - center.y, 0, center.y - Math.max(...ys));
        if (Math.hypot(dx, dy) > radius) continue;
        // Kenarın uzunluğu ve fırçaya en yakın yeri (örnekleyerek).
        let length = 0;
        let near = Infinity;
        let prev = cubic[0];
        for (let k = 0; k <= 24; k++) {
          const q = cubicAt(cubic, k / 24);
          length += Math.hypot(q.x - prev.x, q.y - prev.y);
          near = Math.min(near, Math.hypot(q.x - center.x, q.y - center.y));
          prev = q;
        }
        if (near > radius || length <= spacing) continue;
        const pieces = Math.min(Math.ceil(length / spacing), budget + 1);
        if (pieces < 2) continue;
        splits.push({ contourId: contour.id, index, pieces });
        budget -= pieces - 1;
      }
    }
  }
  if (splits.length === 0) return null;
  // Sondaki kenardan başa doğru: önceki kenarların sırası kaymasın. Bir kenar, sondan başa
  // `j / (j + 1)` noktalarından bölünerek eşit (parametre) parçalara ayrılır.
  let next = doc;
  for (const split of [...splits].reverse()) {
    for (let j = split.pieces - 1; j >= 1; j--) {
      next = splitSegment(
        next,
        layerId,
        split.contourId,
        split.index,
        j / (j + 1),
        createId("pt"),
      ).apply(next);
    }
  }
  return patchDocument(doc, "Liquify", { layers: next.layers });
}

export type PointPatch = Partial<Omit<PathPoint, "id">>;

/** Noktaların verilen alanlarını değiştirir (ör. yalnızca kollar ve mod). */
export function updatePoints(
  doc: KareDocument,
  layerId: Id,
  patches: ReadonlyMap<Id, PointPatch>,
  label = "Edit points",
): Command {
  return editShapes(doc, layerId, label, (shapes) =>
    mapPoints(shapes, (p) => {
      const patch = patches.get(p.id);
      return patch ? { ...p, ...patch } : undefined;
    }),
  );
}

/**
 * Noktaların çizgi kalınlığını (çizgi kalınlığının katı) ayarlar. 1 olan kalınlık kayıttan
 * silinir: düz çizgili şekil dosyada da eskisi gibi kalır.
 */
export function setPointWidths(
  doc: KareDocument,
  layerId: Id,
  widths: ReadonlyMap<Id, number>,
  label = "Line width",
): Command {
  return editShapes(doc, layerId, label, (shapes) =>
    mapPoints(shapes, (p) => {
      const value = widths.get(p.id);
      if (value === undefined) return undefined;
      const width = Math.max(0, Math.round(value * 1000) / 1000);
      if (width === 1) {
        if (p.width === undefined) return undefined;
        const { width: _removed, ...rest } = p;
        void _removed;
        return rest;
      }
      return p.width === width ? undefined : { ...p, width };
    }),
  );
}

/** Konturun `index` parçasının çizgisini gizler; gizliyse yeniden gösterir. Dolgu değişmez. */
export function toggleHiddenEdge(
  doc: KareDocument,
  layerId: Id,
  contourId: Id,
  index: number,
): Command {
  const contour = findContour(vectorShapes(doc, layerId), contourId);
  const start = contour?.points[index];
  if (!contour || !start || index >= segmentCount(contour)) {
    throw new Error(`Edge not found: ${contourId}#${index}`);
  }
  const hidden = contour.hiddenEdges ?? [];
  const showing = hidden.includes(start.id);
  return editShapes(doc, layerId, showing ? "Show edge" : "Hide edge", (shapes) =>
    mapContour(shapes, contourId, (c) => {
      const next = showing ? hidden.filter((id) => id !== start.id) : [...hidden, start.id];
      if (next.length > 0) return { ...c, hiddenEdges: next };
      const { hiddenEdges: _removed, ...rest } = c;
      void _removed;
      return rest;
    }),
  );
}

/**
 * Konturun `index` parçasını siler. Kapalı kontur o parçadan açılır (noktalar parçanın
 * sonundan başlayacak şekilde döner); açık kontur ikiye bölünür, iki noktadan kısa kalan
 * parça atılır. Konturu kalmayan şekil silinir.
 */
export function deleteEdge(doc: KareDocument, layerId: Id, contourId: Id, index: number): Command {
  const shapes = vectorShapes(doc, layerId);
  const contour = findContour(shapes, contourId);
  if (!contour || index < 0 || index >= segmentCount(contour)) {
    throw new Error(`Edge not found: ${contourId}#${index}`);
  }
  const { points } = contour;
  const pieces: (typeof points)[number][][] = contour.closed
    ? [[...points.slice(index + 1), ...points.slice(0, index + 1)]]
    : [points.slice(0, index + 1), points.slice(index + 1)];
  const kept = new Set(pieces.flat().map((p) => p.id));
  const hidden = (contour.hiddenEdges ?? []).filter((id) => kept.has(id));
  const replacement = pieces
    .filter((piece) => piece.length >= 2)
    .map((piece, i) => ({
      id: i === 0 ? contour.id : createId("ctr"),
      points: piece,
      closed: false,
      ...(hidden.length > 0
        ? { hiddenEdges: hidden.filter((id) => piece.some((p) => p.id === id)) }
        : {}),
    }));
  return editShapes(doc, layerId, "Delete edge", (list) =>
    list.flatMap((s) => {
      if (!s.contours.some((c) => c.id === contourId)) return [s];
      const contours = s.contours.flatMap((c) => (c.id === contourId ? replacement : [c]));
      return contours.length > 0 ? [{ ...s, contours }] : [];
    }),
  );
}

function vectorShapes(doc: KareDocument, layerId: Id): ShapeList {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  return layer.shapes;
}

/**
 * Noktaları taşır; kollar noktaya bağıl olduğu için onunla birlikte gider. `frame` verilirse
 * otomatik anahtar kuralı uygulanır: kanalı olan veya 0 dışındaki karede taşınan nokta
 * konumu kanala yazılır, diğerlerinin kayıtlı konumu değişir. `handles`: döndürme ve
 * ölçeklemede noktaların yeni kolları; kollar canlandırılmadığı için yalnızca kayıtlı konumu
 * değişen noktalara yazılır. `fills`: bütünüyle taşınan şekillerin yeni gradyanı ve dokusu;
 * yalnızca bütün noktalarının kayıtlı konumu değişen şekle yazılır.
 */
export function setPointPositions(
  doc: KareDocument,
  layerId: Id,
  positions: ReadonlyMap<Id, Vec2>,
  frame = 0,
  interpolation?: string,
  handles?: ReadonlyMap<Id, Pick<PathPoint, "handleIn" | "handleOut">>,
  fills?: ReadonlyMap<Id, Pick<ShapeStyle, "fillGradient" | "fillTexture">>,
): Command {
  const shapes = vectorShapes(doc, layerId);
  const bases = new Map<Id, Vec2>();
  for (const s of shapes) {
    for (const c of s.contours)
      for (const p of c.points) if (positions.has(p.id)) bases.set(p.id, p);
  }
  const { animation, baseChanges } = keyPointPositions(doc, positions, bases, frame, interpolation);
  const nextShapes =
    baseChanges.size === 0
      ? shapes
      : mapPoints(shapes, (p) => {
          const to = baseChanges.get(p.id);
          return to ? { ...p, x: to.x, y: to.y, ...handles?.get(p.id) } : undefined;
        }).map((s) => {
          const fill = fills?.get(s.id);
          const whole = s.contours.every((c) => c.points.every((p) => baseChanges.has(p.id)));
          return fill && whole ? { ...s, style: { ...s.style, ...fill } } : s;
        });
  return patchDocument(doc, "Move points", {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(nextShapes !== shapes
      ? {
          layers: mapLayer(doc.layers, layerId, (l) =>
            l.type === "vector" ? { ...l, shapes: nextShapes } : l,
          ),
        }
      : {}),
  });
}

/**
 * Noktaları siler; komşu noktalar birbirine bağlanır. Noktası kalmayan kontur, konturu
 * kalmayan şekil silinir; 3'ten az noktası kalan kapalı kontur açılır. Noktaların konum
 * kanalları da silinir.
 */
export function deletePoints(doc: KareDocument, layerId: Id, pointIds: ReadonlySet<Id>): Command {
  const shapes = vectorShapes(doc, layerId).flatMap((s) => {
    if (!s.contours.some((c) => c.points.some((p) => pointIds.has(p.id)))) return [s];
    const contours = s.contours.flatMap((c) => {
      const points = c.points.filter((p) => !pointIds.has(p.id));
      if (points.length === c.points.length) return [c];
      if (points.length === 0) return [];
      return [{ ...c, points, closed: c.closed && points.length >= 3 }];
    });
    return contours.length === 0 ? [] : [{ ...s, contours }];
  });
  let animation = doc.animation;
  for (const pointId of pointIds) {
    if (animation.points[pointId])
      animation = withChannel(animation, { kind: "point", pointId }, undefined);
  }
  return patchDocument(doc, "Delete points", {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    ...(animation !== doc.animation ? { animation } : {}),
  });
}

export function setContourClosed(
  doc: KareDocument,
  layerId: Id,
  contourId: Id,
  closed: boolean,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type === "vector" && !findContour(layer.shapes, contourId)) {
    throw new Error(`Contour not found: ${contourId}`);
  }
  return editShapes(doc, layerId, closed ? "Close shape" : "Open shape", (shapes) =>
    mapContour(shapes, contourId, (c) => ({ ...c, closed })),
  );
}

const STYLE_PROPERTIES: readonly AnimatableStyleProperty[] = [
  "fill",
  "stroke",
  "strokeWidth",
  "strokeStart",
  "strokeEnd",
];

/** Kayıtta olmayan stil özelliklerinin değeri (çizgi açılması: baştan sona). */
const STYLE_DEFAULTS: Partial<Record<AnimatableStyleProperty, number>> = {
  strokeStart: 0,
  strokeEnd: 1,
};

/**
 * Şekillerin stilini değiştirir. Dolgu, çizgi rengi ve kalınlık otomatik anahtar kuralına
 * uyar (`frame` 0 değilse ya da kanal varsa anahtar yazılır, yoksa kayıtlı değer değişir);
 * diğer alanlar (fırça, dolgu kuralı, titreme) her zaman kayıtlı değerdir.
 */
export function setShapeStyle(
  doc: KareDocument,
  layerId: Id,
  shapeIds: ReadonlySet<Id>,
  patch: Partial<ShapeStyle>,
  frame = 0,
  interpolation?: string,
): Command {
  let animation = doc.animation;
  const shapes = vectorShapes(doc, layerId).map((s) => {
    if (!shapeIds.has(s.id)) return s;
    const keyedProperties = new Set<string>();
    for (const property of STYLE_PROPERTIES) {
      if (!(property in patch)) continue;
      const ref = { kind: "style" as const, shapeId: s.id, property };
      const toValue = (v: string | number | null) => (v === null ? NO_COLOR : v);
      const value = toValue(patch[property] as string | number | null);
      const channel = animation.shapes?.[s.id]?.[property] as Channel<string | number> | undefined;
      const keyed = autoKey(
        channel,
        toValue(s.style[property] ?? STYLE_DEFAULTS[property] ?? null),
        frame,
        value,
        interpolation,
      );
      if (keyed) {
        animation = withChannel(animation, ref, keyed);
        keyedProperties.add(property);
      }
    }
    // Anahtarlanan özellikler kayda yazılmaz.
    const base = Object.fromEntries(
      Object.entries(patch).filter(([key]) => !keyedProperties.has(key)),
    ) as Partial<ShapeStyle>;
    // Renk paleti (v2.26): örnek vermeden renk değiştirmek bağlantıyı kaldırır; `undefined` örnek
    // de kaldırır (alan kayıtta kalmasın).
    const unlinks = (["fill", "stroke"] as const).flatMap((property) => {
      const key = property === "fill" ? "fillSwatch" : "strokeSwatch";
      const given = key in patch;
      return (property in patch && !given) || (given && patch[key] === undefined) ? [key] : [];
    });
    if (Object.keys(base).length === 0 && unlinks.every((k) => !(k in s.style))) return s;
    const style = Object.fromEntries(
      Object.entries({ ...s.style, ...base }).filter(([key]) => !unlinks.includes(key)),
    ) as unknown as ShapeStyle;
    return { ...s, style };
  });
  const layers = mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l));
  return patchDocument(doc, "Change style", {
    ...(layers !== doc.layers ? { layers } : {}),
    ...(animation !== doc.animation ? { animation } : {}),
  });
}

export type OrderDirection = "front" | "forward" | "backward" | "back";

const ORDER_LABELS: Record<OrderDirection, string> = {
  front: "Bring to front",
  forward: "Bring forward",
  backward: "Send backward",
  back: "Send to back",
};

/** Şekillerin çizim sırasını değiştirir; seçili şekillerin kendi aralarındaki sıra korunur. */
export function reorderShapes(
  doc: KareDocument,
  layerId: Id,
  shapeIds: ReadonlySet<Id>,
  direction: OrderDirection,
): Command {
  return editShapes(doc, layerId, ORDER_LABELS[direction], (shapes) => {
    const selected = shapes.filter((s) => shapeIds.has(s.id));
    const others = shapes.filter((s) => !shapeIds.has(s.id));
    if (direction === "front") return [...others, ...selected];
    if (direction === "back") return [...selected, ...others];

    const result = [...shapes];
    const swap = (i: number, j: number) => {
      const a = result[i];
      const b = result[j];
      if (a && b) [result[i], result[j]] = [b, a];
    };
    const isSelected = (i: number) => shapeIds.has(result[i]?.id ?? "");
    if (direction === "forward") {
      for (let i = result.length - 2; i >= 0; i--) {
        if (isSelected(i) && !isSelected(i + 1)) swap(i, i + 1);
      }
    } else {
      for (let i = 1; i < result.length; i++) {
        if (isSelected(i) && !isSelected(i - 1)) swap(i, i - 1);
      }
    }
    return result;
  });
}

/**
 * Şekilleri tek şekilde birleştirir: tüm konturlar en alttaki seçili şekle taşınır ve onun
 * stilini alır. İç içe konturlar dolgu kuralına göre delik olur.
 */
export function combineShapes(doc: KareDocument, layerId: Id, shapeIds: ReadonlySet<Id>): Command {
  return editShapes(doc, layerId, "Combine shapes", (shapes) => {
    const selected = shapes.filter((s) => shapeIds.has(s.id));
    const target = selected[0];
    if (!target || selected.length < 2) return shapes;
    const merged: Shape = { ...target, contours: selected.flatMap((s) => s.contours) };
    return shapes.flatMap((s) => (s === target ? [merged] : shapeIds.has(s.id) ? [] : [s]));
  });
}
