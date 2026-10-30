import {
  createDocument,
  createPoint,
  createVectorLayer,
  DEFAULT_STYLE,
  evaluate,
  type KareDocument,
  type ResolvedVectorLayer,
  type Shape,
  type ShapeStyle,
} from "../src";

/** Test için belirli şekillerle tek vektör katmanlı doküman. */
export function docWithShapes(...shapes: Shape[]): { doc: KareDocument; layerId: string } {
  const layer = { ...createVectorLayer("Katman 1"), shapes };
  return { doc: { ...createDocument(), layers: [layer] }, layerId: layer.id };
}

/** Dokümandaki ilk katmanın şekilleri (vektör değilse boş). */
export function shapesIn(doc: KareDocument): readonly Shape[] {
  const layer = doc.layers[0];
  return layer?.type === "vector" ? layer.shapes : [];
}

/** Dokümandaki ilk katmanın çözülmüş hali. */
export function resolvedVector(doc: KareDocument): ResolvedVectorLayer {
  const layer = evaluate(doc, 0).layers[0];
  if (layer?.kind !== "vector") throw new Error("vektör katmanı yok");
  return layer;
}

/**
 * `[x, y]` çiftlerinden tek konturlu şekil. Kontur kimliği `<id>.c`, nokta kimlikleri
 * `<id>.p0`, `<id>.p1`... olur.
 */
export function shape(
  id: string,
  coords: [number, number][],
  closed = false,
  style: Partial<ShapeStyle> = {},
): Shape {
  return {
    id,
    contours: [
      {
        id: `${id}.c`,
        closed,
        points: coords.map(([x, y], i) => createPoint(x, y, `${id}.p${i}`)),
      },
    ],
    style: { ...DEFAULT_STYLE, ...style },
  };
}

export function pointsOf(s: Shape | undefined) {
  return s?.contours.flatMap((c) => c.points) ?? [];
}
