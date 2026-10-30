import { createDocument, type KareDocument, type Shape } from "../src";

/** Test için belirli şekillerle tek katmanlı doküman. */
export function docWithShapes(...shapes: Shape[]): { doc: KareDocument; layerId: string } {
  const base = createDocument();
  const layer = base.layers[0];
  if (!layer) throw new Error("varsayılan katman yok");
  return { doc: { ...base, layers: [{ ...layer, shapes }] }, layerId: layer.id };
}

/** `[x, y]` çiftlerinden `p0`, `p1`... kimlikli şekil. */
export function shape(id: string, coords: [number, number][], closed = false): Shape {
  return { id, closed, points: coords.map(([x, y], i) => ({ id: `${id}.p${i}`, x, y })) };
}
