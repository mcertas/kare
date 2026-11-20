import { pointInPolygons, type Vec2 } from "@kare/geometry";
import { omitKeys } from "../animation";
import {
  cutContour,
  polygonsRegion,
  regionContours,
  regionDifference,
  regionsOverlap,
  regionUnion,
  shapeRegion,
  type Region,
} from "../boolean";
import type { Command } from "../command";
import { DEFAULT_STYLE, type KareDocument, type Shape } from "../document";
import { createId, type Id } from "../ids";
import { findFillArea, type FillAreaOptions, type FillBoundaryShape } from "../fill-region";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Blob fırça ve silgi (v1.1). Fırçanın izi (katman koordinatında kapalı çokgenler) bölgeye
// çevrilir; Blob aynı renkteki çizgisiz şekillerle birleşir, Erase değdiği şekillerden keser.
// Değişen şekillerin noktaları yeniden üretilir; eski noktaların kanalları silinir.

/** Örnekleme aralığı ve sadeleştirme payı, katman biriminde (araç ekran pikselinden çevirir). */
export interface PaintPrecision {
  readonly step: number;
  readonly tolerance: number;
}

const pointIds = (shapes: readonly Shape[]) =>
  shapes.flatMap((s) => s.contours.flatMap((c) => c.points.map((p) => p.id)));

function vectorLayer(doc: KareDocument, layerId: Id) {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  return layer;
}

/** Katmanın şekillerini değiştirir; artık var olmayan noktaların kanallarını siler. */
function patch(
  doc: KareDocument,
  layerId: Id,
  label: string,
  before: readonly Shape[],
  shapes: readonly Shape[],
): Command {
  const kept = new Set(pointIds(shapes));
  const gone = pointIds(before).filter((id) => !kept.has(id));
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    animation: { ...doc.animation, points: omitKeys(doc.animation.points, gone) },
  });
}

/**
 * Blob fırça: izi dolu bir şekil olarak ekler. İz, aynı dolgu rengindeki, çizgisiz ve fırçasız
 * şekillere değiyorsa onlarla tek şekilde birleşir (Moho'daki gibi); yeni şekil birleşenlerin
 * en üsttekinin yerine geçer.
 */
export function blobPaint(
  doc: KareDocument,
  layerId: Id,
  stroke: readonly (readonly Vec2[])[],
  fill: string,
  { step, tolerance }: PaintPrecision,
): Command {
  const layer = vectorLayer(doc, layerId);
  const blob = polygonsRegion(stroke);
  const targets = layer.shapes.filter(
    (s) =>
      s.style.fill === fill &&
      s.style.stroke === null &&
      !s.style.brush &&
      regionsOverlap(shapeRegion(s, step), blob),
  );
  const merged = regionUnion(blob, ...targets.map((s) => shapeRegion(s, step)));
  const contours = regionContours(merged, tolerance);
  if (contours.length === 0) return patch(doc, layerId, "Blob", layer.shapes, layer.shapes);
  const base = targets.at(-1);
  const shape: Shape = base
    ? { ...base, contours, style: { ...base.style, fillRule: "evenodd" } }
    : {
        id: createId("shp"),
        contours,
        style: { ...DEFAULT_STYLE, fill, stroke: null, fillRule: "evenodd" },
      };
  const shapes = base
    ? layer.shapes.flatMap((s) => (s === base ? [shape] : targets.includes(s) ? [] : [s]))
    : [...layer.shapes, shape];
  return patch(doc, layerId, "Blob", layer.shapes, shapes);
}

/**
 * Silgi: izin altında kalan kısımları siler. Dolgulu şekillerin alanından iz çıkarılır; açık
 * çizgiler ve dolgusuz konturlar silinen yerden bölünür. Tamamen silinen şekil kalkar.
 */
export function eraseRegion(
  doc: KareDocument,
  layerId: Id,
  stroke: readonly (readonly Vec2[])[],
  { step, tolerance }: PaintPrecision,
): Command {
  const layer = vectorLayer(doc, layerId);
  const region: Region = polygonsRegion(stroke);
  const rings = region.flatMap((polygon) =>
    polygon.map((ring) => ring.map(([x, y]) => ({ x, y }))),
  );
  const inside = (p: Vec2) => pointInPolygons(rings, p, "evenodd");

  const shapes = layer.shapes.flatMap((shape): Shape[] => {
    const filled = shape.style.fill !== null && shape.contours.some((c) => c.closed);
    const area = filled ? shapeRegion(shape, step) : [];
    const cutArea = filled && regionsOverlap(area, region);
    const lines = shape.contours.filter((c) => !(filled && c.closed));
    const cutLines = lines.map((c) => cutContour(c, inside, step, tolerance));
    const linesChanged = cutLines.some((pieces, i) => pieces[0] !== lines[i]);
    if (!cutArea && !linesChanged) return [shape];
    const closed = cutArea
      ? regionContours(regionDifference(area, region), tolerance)
      : shape.contours.filter((c) => filled && c.closed);
    const contours = [...closed, ...cutLines.flat()];
    if (contours.length === 0) return [];
    return [
      {
        ...shape,
        contours,
        style: cutArea ? { ...shape.style, fillRule: "evenodd" } : shape.style,
      },
    ];
  });
  return patch(doc, layerId, "Erase", layer.shapes, shapes);
}

/**
 * Boşluk kapatan kova (v1.14): `point`'i çevreleyen kapalı alanı `fill` renginde, çizgisiz yeni
 * bir şekille doldurur. Şekil alana değen en alttaki şeklin hemen altına konur; böylece
 * çizgiler dolgunun üstünde kalır. Alan kapalı değilse `null`.
 *
 * `boundary` duvar olarak kullanılacak şekillerdir (araç bu karedeki görünen hallerini verir);
 * verilmezse katmanın kayıtlı şekilleri.
 */
export function fillArea(
  doc: KareDocument,
  layerId: Id,
  point: Vec2,
  fill: string,
  options: FillAreaOptions,
  boundary?: readonly FillBoundaryShape[],
): Command | null {
  const layer = vectorLayer(doc, layerId);
  const area = findFillArea(boundary ?? layer.shapes, point, options);
  if (!area) return null;
  const shape: Shape = {
    id: createId("shp"),
    contours: area.contours,
    style: { ...DEFAULT_STYLE, fill, stroke: null, fillRule: "evenodd" },
  };
  const below = layer.shapes.findIndex((s) => s.id === area.belowShapeId);
  const at = below === -1 ? 0 : below;
  const shapes = [...layer.shapes.slice(0, at), shape, ...layer.shapes.slice(at)];
  return patch(doc, layerId, "Fill", layer.shapes, shapes);
}
