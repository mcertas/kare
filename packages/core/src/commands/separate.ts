import { polygonsRegion, regionsOverlap, densePolyline } from "../boolean";
import type { Command } from "../command";
import { pointInPolygons, type Vec2 } from "@kare/geometry";
import type { Animation, Contour, KareDocument, Shape } from "../document";
import { createId, type Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Tek şeklin ayrı parçalarını bağımsız şekillere bölme: silgi kesince ve Separate komutuyla.

/**
 * Yeni şekillere, ayrıldıkları şeklin stil kanallarını (renk, kalınlık animasyonu) verir; ana
 * animasyonda ve aksiyonlarda. `copies`: yeni kimlik → kaynak şeklin kimliği.
 */
export function copyStyleChannels(doc: KareDocument, copies: ReadonlyMap<Id, Id>) {
  const add = (animation: Animation): Animation => {
    const added = [...copies].flatMap(([id, source]) => {
      const channels = animation.shapes?.[source];
      return channels ? [[id, channels] as const] : [];
    });
    return added.length === 0
      ? animation
      : { ...animation, shapes: { ...animation.shapes, ...Object.fromEntries(added) } };
  };
  return {
    animation: add(doc.animation),
    actions: doc.actions.map((a) => {
      const animation = add(a.animation);
      return animation === a.animation ? a : { ...a, animation };
    }),
  };
}

const boxArea = (points: readonly Vec2[]) => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
};

/**
 * Birbirinden ayrı duran parçalar: delikler dış hatlarıyla, üst üste binen hatlar birlikte
 * kalır; deliğin içindeki ada ve her açık çizgi kendi parçasıdır.
 */
export function shapePieces(shape: Shape): Contour[][] {
  const contours = shape.contours;
  if (contours.length < 2) return [[...contours]];
  const group = contours.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : root(group[i] ?? i));
  const closed = contours.flatMap((c, i) => {
    if (!c.closed || c.points.length < 3) return [];
    // Birkaç bin örnek yeter: yalnızca iç içe mi, değiyor mu diye bakılır.
    const line = densePolyline(c, Math.max(1, Math.sqrt(boxArea(c.points)) / 50));
    return [{ i, line, area: boxArea(line), region: polygonsRegion([line]) }];
  });
  type Ring = (typeof closed)[number];
  const contains = (a: Ring, b: Ring) =>
    a !== b && a.area > b.area && b.line.every((p) => pointInPolygons([a.line], p, "evenodd"));
  for (const ring of closed) {
    const around = closed.filter((o) => contains(o, ring)).sort((a, b) => a.area - b.area);
    // Tek sayıda hattın içindeki hat deliktir; onu saran en küçük hatta aittir.
    const owner = around.length % 2 === 1 ? around[0] : undefined;
    if (owner) group[root(ring.i)] = root(owner.i);
    for (const other of closed) {
      if (other.i <= ring.i || contains(other, ring) || contains(ring, other)) continue;
      if (regionsOverlap(ring.region, other.region)) group[root(other.i)] = root(ring.i);
    }
  }
  const pieces = new Map<number, Contour[]>();
  contours.forEach((c, i) => {
    const key = root(i);
    pieces.set(key, [...(pieces.get(key) ?? []), c]);
  });
  return [...pieces.values()];
}

/** Seçili şekillerin ayrı parçalarını bağımsız şekiller yapar; görüntü değişmez. */
export function separateShapes(doc: KareDocument, layerId: Id, shapeIds: ReadonlySet<Id>): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  const copies = new Map<Id, Id>();
  const shapes = layer.shapes.flatMap((shape): Shape[] => {
    if (!shapeIds.has(shape.id)) return [shape];
    const pieces = shapePieces(shape);
    if (pieces.length < 2) return [shape];
    return pieces.map((contours, k) => {
      if (k === 0) return { ...shape, contours };
      const id = createId("shp");
      copies.set(id, shape.id);
      return { ...shape, id, contours };
    });
  });
  return patchDocument(doc, "Separate pieces", {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    ...copyStyleChannels(doc, copies),
  });
}
