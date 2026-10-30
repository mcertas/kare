import { describe, expect, it } from "vitest";
import {
  addShape,
  deletePoints,
  insertPoint,
  setPointPositions,
  setShapeClosed,
  type KareDocument,
} from "../src";
import { docWithShapes, shape } from "./fixtures";

function shapesOf(doc: KareDocument) {
  return doc.layers[0]?.shapes ?? [];
}

function coords(doc: KareDocument, index = 0) {
  return shapesOf(doc)[index]?.points.map((p) => [p.x, p.y]);
}

describe("vektör komutları", () => {
  it("addShape şekli ekler ve geri alır", () => {
    const { doc, layerId } = docWithShapes();
    const cmd = addShape(doc, layerId, shape("s", [[1, 2]]));
    const next = cmd.apply(doc);
    expect(shapesOf(next)).toHaveLength(1);
    expect(cmd.revert(next)).toEqual(doc);
  });

  it("insertPoint başa, araya ve sona ekler", () => {
    const { doc, layerId } = docWithShapes(
      shape("s", [
        [0, 0],
        [10, 0],
      ]),
    );
    let d = insertPoint(doc, layerId, "s", 2, { id: "end", x: 20, y: 0 }).apply(doc);
    d = insertPoint(d, layerId, "s", 1, { id: "mid", x: 5, y: 0 }).apply(d);
    d = insertPoint(d, layerId, "s", 0, { id: "start", x: -5, y: 0 }).apply(d);
    expect(shapesOf(d)[0]?.points.map((p) => p.id)).toEqual([
      "start",
      "s.p0",
      "mid",
      "s.p1",
      "end",
    ]);
  });

  it("setPointPositions yalnızca verilen noktaları taşır, diğer şekillere dokunmaz", () => {
    const a = shape("a", [
      [0, 0],
      [10, 0],
    ]);
    const b = shape("b", [[50, 50]]);
    const { doc, layerId } = docWithShapes(a, b);
    const cmd = setPointPositions(doc, layerId, new Map([["a.p1", { x: 10, y: 7 }]]));
    const next = cmd.apply(doc);
    expect(coords(next)).toEqual([
      [0, 0],
      [10, 7],
    ]);
    expect(shapesOf(next)[1]).toBe(b);
    expect(cmd.revert(next)).toEqual(doc);
  });

  it("deletePoints komşuları birleştirir, boş şekli siler, kapalı şekli gerekirse açar", () => {
    const tri = shape(
      "tri",
      [
        [0, 0],
        [10, 0],
        [5, 5],
      ],
      true,
    );
    const dot = shape("dot", [[100, 100]]);
    const { doc, layerId } = docWithShapes(tri, dot);
    const next = deletePoints(doc, layerId, new Set(["tri.p1", "dot.p0"])).apply(doc);

    expect(shapesOf(next)).toHaveLength(1);
    expect(coords(next)).toEqual([
      [0, 0],
      [5, 5],
    ]);
    expect(shapesOf(next)[0]?.closed).toBe(false);
  });

  it("setShapeClosed şekli kapatır", () => {
    const { doc, layerId } = docWithShapes(
      shape("s", [
        [0, 0],
        [1, 0],
        [1, 1],
      ]),
    );
    const cmd = setShapeClosed(doc, layerId, "s", true);
    expect(cmd.label).toBe("Şekli kapat");
    expect(shapesOf(cmd.apply(doc))[0]?.closed).toBe(true);
  });

  it("olmayan katman için hata verir", () => {
    const { doc } = docWithShapes();
    expect(() => addShape(doc, "lyr_yok", shape("s", []))).toThrow();
  });
});
