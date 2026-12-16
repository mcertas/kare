import { describe, expect, it } from "vitest";
import {
  convertToSymbol,
  createDocument,
  createImageLayer,
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  layersAt,
  type KareDocument,
  type Layer,
} from "../src";

const square = (id: string, x: number, size = 100, fill: string | null = "#ff0000"): Layer => {
  const p = [
    [x, 0],
    [x + size, 0],
    [x + size, size],
    [x, size],
  ].map(([px, py]) => createPoint(px ?? 0, py ?? 0));
  const layer = createVectorLayer(id);
  return { ...layer, id, shapes: [createShape(p, { fill, stroke: "#000000" }, true)] };
};
const docWith = (layers: Layer[]): KareDocument => ({ ...createDocument(), layers });
const at = (doc: KareDocument, x: number, y: number) =>
  layersAt(doc, evaluate(doc, 0), { x, y }, 4);

describe("imlecin altındaki katmanlar", () => {
  it("üstteki önce gelir; çizimin dışında boş", () => {
    const doc = docWith([square("alt", 0), square("ust", 50)]);
    expect(at(doc, 75, 50)).toEqual(["ust", "alt"]);
    expect(at(doc, 25, 50)).toEqual(["alt"]);
    expect(at(doc, 400, 400)).toEqual([]);
  });

  it("gizli katman yok; dolgusuz şekil yalnızca çizgisinden", () => {
    const doc = docWith([{ ...square("a", 0), visible: false }, square("b", 0, 100, null)]);
    expect(at(doc, 50, 50)).toEqual([]);
    expect(at(doc, 0, 50)).toEqual(["b"]);
  });

  it("resim dikdörtgeniyle, sembolün içi sembol katmanıyla bulunur", () => {
    const image = { ...createImageLayer("r", "data:,", 40, 40), id: "r" };
    expect(at(docWith([image]), 20, 20)).toEqual(["r"]);
    const base = docWith([square("a", 0)]);
    const { command, instanceId } = convertToSymbol(base, "a");
    expect(at(command.apply(base), 50, 50)).toEqual([instanceId]);
  });
});
