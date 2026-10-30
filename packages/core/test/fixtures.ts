import {
  createDocument,
  createPoint,
  DEFAULT_STYLE,
  type KareDocument,
  type Shape,
  type ShapeStyle,
} from "../src";

/** Test için belirli şekillerle tek katmanlı doküman. */
export function docWithShapes(...shapes: Shape[]): { doc: KareDocument; layerId: string } {
  const base = createDocument();
  const layer = base.layers[0];
  if (!layer) throw new Error("varsayılan katman yok");
  return { doc: { ...base, layers: [{ ...layer, shapes }] }, layerId: layer.id };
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
