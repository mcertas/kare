import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { evaluate, hitTestLayer, hitTestScene, type ResolvedLayer } from "../src";
import { docWithShapes, shape } from "./fixtures";

function layerOf(...shapes: Parameters<typeof docWithShapes>): ResolvedLayer {
  const layer = evaluate(docWithShapes(...shapes).doc, 0).layers[0];
  if (!layer) throw new Error("katman yok");
  return layer;
}

const square = shape(
  "sq",
  [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ],
  true,
);

describe("hitTestLayer", () => {
  it("tolerans içindeki noktayı bulur", () => {
    const hit = hitTestLayer(layerOf(square), vec2(103, -2), 5);
    expect(hit).toMatchObject({ kind: "point", shapeId: "sq", pointId: "sq.p1" });
  });

  it("tolerans dışında hiçbir şey bulmaz", () => {
    expect(hitTestLayer(layerOf(square), vec2(50, 50), 5)).toBeNull();
  });

  it("çizgiye yakınsa parçayı ve üzerindeki noktayı verir", () => {
    const hit = hitTestLayer(layerOf(square), vec2(50, 3), 5);
    expect(hit).toEqual({
      kind: "segment",
      layerId: expect.any(String),
      shapeId: "sq",
      index: 0,
      point: vec2(50, 0),
    });
  });

  it("kapalı şeklin kapanış parçasını bulur", () => {
    const hit = hitTestLayer(layerOf(square), vec2(-2, 50), 5);
    expect(hit).toMatchObject({ kind: "segment", index: 3 });
  });

  it("açık şeklin son ve ilk noktası arasında parça yoktur", () => {
    const open = { ...square, closed: false };
    expect(hitTestLayer(layerOf(open), vec2(-2, 50), 5)).toBeNull();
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
