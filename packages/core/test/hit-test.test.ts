import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { evaluate, hitTestLayer, hitTestScene, type ResolvedLayer, type Shape } from "../src";
import { docWithShapes, shape } from "./fixtures";

function layerOf(...shapes: Shape[]): ResolvedLayer {
  const layer = evaluate(docWithShapes(...shapes).doc, 0).layers[0];
  if (!layer) throw new Error("katman yok");
  return layer;
}

const squareCoords: [number, number][] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
const square = shape("sq", squareCoords, true);

describe("hitTestLayer", () => {
  it("tolerans içindeki noktayı bulur", () => {
    const hit = hitTestLayer(layerOf(square), vec2(103, -2), 5);
    expect(hit).toMatchObject({
      kind: "point",
      shapeId: "sq",
      contourId: "sq.c",
      pointId: "sq.p1",
    });
  });

  it("dolgusuz şeklin içinde hiçbir şey bulmaz", () => {
    expect(hitTestLayer(layerOf(square), vec2(50, 50), 5)).toBeNull();
  });

  it("dolgusuz şeklin içini istenirse bulur", () => {
    const hit = hitTestLayer(layerOf(square), vec2(50, 50), 5, { includeUnfilled: true });
    expect(hit).toEqual({ kind: "fill", layerId: expect.any(String), shapeId: "sq" });
  });

  it("çizgiye yakınsa parçayı ve üzerindeki noktayı verir", () => {
    const hit = hitTestLayer(layerOf(square), vec2(50, 3), 5);
    expect(hit).toMatchObject({ kind: "segment", shapeId: "sq", index: 0, point: vec2(50, 0) });
  });

  it("kapalı şeklin kapanış parçasını bulur", () => {
    const hit = hitTestLayer(layerOf(square), vec2(-2, 50), 5);
    expect(hit).toMatchObject({ kind: "segment", index: 3 });
  });

  it("açık şeklin son ve ilk noktası arasında parça yoktur", () => {
    const open = shape("sq", squareCoords, false);
    expect(hitTestLayer(layerOf(open), vec2(-2, 50), 5)).toBeNull();
  });

  it("eğri parçada çizimle aynı eğriyi kullanır", () => {
    const base = shape("c", [
      [0, 0],
      [100, 0],
    ]);
    const [a, b] = base.contours[0]?.points ?? [];
    if (!a || !b) throw new Error();
    // Yukarı doğru kavis: t=0.5'te tepe noktası y = 0.75 * 80 = 60.
    const curved: Shape = {
      ...base,
      contours: [
        {
          id: "c.c",
          closed: false,
          points: [
            { ...a, handleOut: vec2(0, 80) },
            { ...b, handleIn: vec2(0, 80) },
          ],
        },
      ],
    };
    expect(hitTestLayer(layerOf(curved), vec2(50, 62), 5)).toMatchObject({ kind: "segment" });
    // Düz çizginin olacağı yerde (y=0) artık bir şey yok.
    expect(hitTestLayer(layerOf(curved), vec2(50, 0), 5)).toBeNull();
  });

  it("nokta, ona daha yakın bir çizgiye göre önceliklidir", () => {
    const hit = hitTestLayer(layerOf(square), vec2(4, 1), 5);
    expect(hit).toMatchObject({ kind: "point", pointId: "sq.p0" });
  });

  it("aynı yerdeki noktalardan üstteki şekli seçer", () => {
    const below = shape("alt", [[10, 10]]);
    const above = shape("ust", [[10, 10]]);
    expect(hitTestLayer(layerOf(below, above), vec2(10, 10), 5)).toMatchObject({
      shapeId: "ust",
    });
  });

  it("delikli şekilde deliğin içi dolgu sayılmaz", () => {
    const outer = shape("d", squareCoords, true, { fill: "#ff0000", fillRule: "evenodd" });
    const hole = shape(
      "h",
      [
        [25, 25],
        [75, 25],
        [75, 75],
        [25, 75],
      ],
      true,
    );
    const donut: Shape = { ...outer, contours: [...outer.contours, ...hole.contours] };
    const layer = layerOf(donut);
    expect(hitTestLayer(layer, vec2(10, 50), 2)).toMatchObject({ kind: "fill", shapeId: "d" });
    expect(hitTestLayer(layer, vec2(50, 50), 2)).toBeNull();
  });

  it("dolguda üstteki şekil kazanır", () => {
    const below = shape("alt", squareCoords, true, { fill: "#000000" });
    const above = shape("ust", squareCoords, true, { fill: "#ffffff" });
    expect(hitTestLayer(layerOf(below, above), vec2(50, 50), 2)).toMatchObject({
      kind: "fill",
      shapeId: "ust",
    });
  });
});

describe("hitTestScene", () => {
  it("gizli katmanı atlar", () => {
    const { doc } = docWithShapes(square);
    const scene = evaluate(
      { ...doc, layers: doc.layers.map((l) => ({ ...l, visible: false })) },
      0,
    );
    expect(hitTestScene(scene, vec2(0, 0), 5)).toBeNull();
    expect(hitTestScene(evaluate(doc, 0), vec2(0, 0), 5)).not.toBeNull();
  });
});
