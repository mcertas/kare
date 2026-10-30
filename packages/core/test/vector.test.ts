import { cubicAt, vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  addShape,
  combineShapes,
  deletePoints,
  insertPoint,
  createPoint,
  reorderShapes,
  segmentCubic,
  setContourClosed,
  setPointPositions,
  setShapeStyle,
  splitSegment,
  updatePoints,
  type KareDocument,
  type PathPoint,
} from "../src";
import { docWithShapes, pointsOf, shape } from "./fixtures";

function shapesOf(doc: KareDocument) {
  return doc.layers[0]?.shapes ?? [];
}

function coords(doc: KareDocument, index = 0) {
  return pointsOf(shapesOf(doc)[index]).map((p) => [p.x, p.y]);
}

const line = () =>
  shape("s", [
    [0, 0],
    [10, 0],
  ]);

describe("vektör komutları", () => {
  it("addShape şekli ekler ve geri alır", () => {
    const { doc, layerId } = docWithShapes();
    const cmd = addShape(doc, layerId, shape("s", [[1, 2]]));
    const next = cmd.apply(doc);
    expect(shapesOf(next)).toHaveLength(1);
    expect(cmd.revert(next)).toEqual(doc);
  });

  it("insertPoint başa, araya ve sona ekler", () => {
    const { doc, layerId } = docWithShapes(line());
    let d = insertPoint(doc, layerId, "s.c", 2, createPoint(20, 0, "end")).apply(doc);
    d = insertPoint(d, layerId, "s.c", 1, createPoint(5, 0, "mid")).apply(d);
    d = insertPoint(d, layerId, "s.c", 0, createPoint(-5, 0, "start")).apply(d);
    expect(pointsOf(shapesOf(d)[0]).map((p) => p.id)).toEqual([
      "start",
      "s.p0",
      "mid",
      "s.p1",
      "end",
    ]);
  });

  it("setPointPositions yalnızca verilen noktaları taşır, diğer şekillere dokunmaz", () => {
    const a = line();
    const b = shape("b", [[50, 50]]);
    const { doc, layerId } = docWithShapes(a, b);
    const cmd = setPointPositions(doc, layerId, new Map([["s.p1", { x: 10, y: 7 }]]));
    const next = cmd.apply(doc);
    expect(coords(next)).toEqual([
      [0, 0],
      [10, 7],
    ]);
    expect(shapesOf(next)[1]).toBe(b);
    expect(cmd.revert(next)).toEqual(doc);
  });

  it("updatePoints kolları ve modu değiştirir", () => {
    const { doc, layerId } = docWithShapes(line());
    const p1 = pointsOf(shapesOf(doc)[0])[1] as PathPoint;
    const changed: PathPoint = { ...p1, mode: "symmetric", handleIn: vec2(-3, 4) };
    const next = updatePoints(doc, layerId, new Map([[p1.id, changed]])).apply(doc);
    expect(pointsOf(shapesOf(next)[0])[1]).toEqual(changed);
  });

  it("deletePoints komşuları birleştirir, boş şekli siler, kapalı konturu gerekirse açar", () => {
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
    expect(shapesOf(next)[0]?.contours[0]?.closed).toBe(false);
  });

  it("setContourClosed konturu kapatır", () => {
    const { doc, layerId } = docWithShapes(
      shape("s", [
        [0, 0],
        [1, 0],
        [1, 1],
      ]),
    );
    const cmd = setContourClosed(doc, layerId, "s.c", true);
    expect(cmd.label).toBe("Şekli kapat");
    expect(shapesOf(cmd.apply(doc))[0]?.contours[0]?.closed).toBe(true);
    expect(() => setContourClosed(doc, layerId, "yok", true)).toThrow();
  });

  it("olmayan katman için hata verir", () => {
    const { doc } = docWithShapes();
    expect(() => addShape(doc, "lyr_yok", shape("s", []))).toThrow();
  });
});

describe("splitSegment", () => {
  it("düz parçayı doğrusal konumdan kolsuz noktayla böler", () => {
    const { doc, layerId } = docWithShapes(line());
    const next = splitSegment(doc, layerId, "s.c", 0, 0.25, "yeni").apply(doc);
    const points = pointsOf(shapesOf(next)[0]);
    expect(points.map((p) => p.id)).toEqual(["s.p0", "yeni", "s.p1"]);
    expect(points[1]).toMatchObject({ x: 2.5, y: 0, mode: "corner", handleIn: { x: 0, y: 0 } });
  });

  it("eğri parçayı şeklini bozmadan böler", () => {
    const curved = shape("c", [
      [0, 0],
      [100, 0],
    ]);
    const [p0, p1] = pointsOf(curved) as [PathPoint, PathPoint];
    const a: PathPoint = { ...p0, mode: "smooth", handleOut: vec2(30, 60) };
    const b: PathPoint = { ...p1, mode: "smooth", handleIn: vec2(-20, 80) };
    const { doc, layerId } = docWithShapes({
      ...curved,
      contours: [{ id: "c.c", closed: false, points: [a, b] }],
    });
    const original = segmentCubic(a, b);

    const next = splitSegment(doc, layerId, "c.c", 0, 0.4, "yeni").apply(doc);
    const [na, mid, nb] = pointsOf(shapesOf(next)[0]) as [PathPoint, PathPoint, PathPoint];
    expect(mid.mode).toBe("smooth");

    // Bölünmüş iki parça orijinal eğrinin aynı noktalarından geçer.
    const left = segmentCubic(na, mid);
    const right = segmentCubic(mid, nb);
    for (const [part, t, tOriginal] of [
      [left, 0.5, 0.2],
      [right, 0.5, 0.7],
    ] as const) {
      const got = cubicAt(part, t);
      const want = cubicAt(original, tOriginal);
      expect(got.x).toBeCloseTo(want.x, 9);
      expect(got.y).toBeCloseTo(want.y, 9);
    }
  });
});

describe("stil ve sıra", () => {
  const three = () =>
    docWithShapes(shape("a", [[0, 0]]), shape("b", [[1, 1]]), shape("c", [[2, 2]]));
  const order = (doc: KareDocument) => shapesOf(doc).map((s) => s.id);

  it("setShapeStyle yalnızca seçili şekillerin stilini değiştirir", () => {
    const { doc, layerId } = three();
    const next = setShapeStyle(doc, layerId, new Set(["b"]), { fill: "#ff0000" }).apply(doc);
    expect(shapesOf(next).map((s) => s.style.fill)).toEqual([null, "#ff0000", null]);
    expect(shapesOf(next)[1]?.style.stroke).toBe(shapesOf(doc)[1]?.style.stroke);
  });

  it("reorderShapes dört yönde çalışır", () => {
    const { doc, layerId } = three();
    const run = (ids: string[], dir: Parameters<typeof reorderShapes>[3]) =>
      order(reorderShapes(doc, layerId, new Set(ids), dir).apply(doc));
    expect(run(["a"], "front")).toEqual(["b", "c", "a"]);
    expect(run(["c"], "back")).toEqual(["c", "a", "b"]);
    expect(run(["a"], "forward")).toEqual(["b", "a", "c"]);
    expect(run(["c"], "forward")).toEqual(["a", "b", "c"]);
    expect(run(["b", "c"], "backward")).toEqual(["b", "c", "a"]);
  });

  it("combineShapes konturları en alttaki şekle toplar ve onun stilini korur", () => {
    const { doc, layerId } = docWithShapes(
      shape("a", [[0, 0]], false, { fill: "#111111" }),
      shape("b", [[1, 1]]),
      shape("c", [[2, 2]], false, { fill: "#333333" }),
    );
    const next = combineShapes(doc, layerId, new Set(["c", "a"])).apply(doc);
    expect(order(next)).toEqual(["a", "b"]);
    const merged = shapesOf(next)[0];
    expect(merged?.contours.map((c) => c.id)).toEqual(["a.c", "c.c"]);
    expect(merged?.style.fill).toBe("#111111");
  });
});
