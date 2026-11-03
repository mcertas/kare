import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  copyLayer,
  copyShapes,
  createGroupLayer,
  deleteShapes,
  evaluate,
  flattenLayers,
  pasteLayer,
  pasteShapes,
  setLayerValues,
  setPointPositions,
  type KareDocument,
} from "../src";
import { docWithShapes, pointsOf, shape, shapesIn } from "./fixtures";

function animatedDoc() {
  const { doc, layerId } = docWithShapes(
    shape("a", [
      [0, 0],
      [10, 0],
    ]),
    shape("b", [[50, 50]]),
  );
  // a.p1 10. karede (10, 30)'a gider.
  const d = setPointPositions(doc, layerId, new Map([["a.p1", vec2(10, 30)]]), 10).apply(doc);
  return { doc: d, layerId };
}

describe("şekil kopyala / yapıştır", () => {
  it("yeni kimliklerle, kaydırılmış olarak en üste yapıştırır; kaynak değişmez", () => {
    const { doc, layerId } = animatedDoc();
    const clip = copyShapes(doc, layerId, new Set(["a"]));
    const { command, pointIds } = pasteShapes(doc, layerId, clip, vec2(5, 5));
    const next = command.apply(doc);

    const shapes = shapesIn(next);
    expect(shapes).toHaveLength(3);
    const pasted = shapes[2];
    expect(pasted?.id).not.toBe("a");
    expect(pointsOf(pasted).map((p) => [p.x, p.y])).toEqual([
      [5, 5],
      [15, 5],
    ]);
    expect(pointIds).toEqual(pointsOf(pasted).map((p) => p.id));
    expect(shapes[0]).toBe(shapesIn(doc)[0]);
  });

  it("noktaların animasyonunu da kaydırarak kopyalar", () => {
    const { doc, layerId } = animatedDoc();
    const clip = copyShapes(doc, layerId, new Set(["a"]));
    const next = pasteShapes(doc, layerId, clip, vec2(5, 5)).command.apply(doc);
    const layer = evaluate(next, 10).layers[0];
    const pasted = layer?.kind === "vector" ? layer.shapes[2] : undefined;
    expect(pasted?.contours[0]?.points[1]).toMatchObject({ x: 15, y: 35 });
  });

  it("geri alınınca eski haline döner", () => {
    const { doc, layerId } = animatedDoc();
    const { command } = pasteShapes(doc, layerId, copyShapes(doc, layerId, new Set(["a", "b"])));
    expect(command.revert(command.apply(doc))).toEqual(doc);
  });

  it("deleteShapes şekilleri ve nokta kanallarını siler", () => {
    const { doc, layerId } = animatedDoc();
    const next = deleteShapes(doc, layerId, new Set(["a"])).apply(doc);
    expect(shapesIn(next).map((s) => s.id)).toEqual(["b"]);
    expect(next.animation.points).toEqual({});
  });
});

describe("katman kopyala / yapıştır", () => {
  function groupDoc(): KareDocument {
    const { doc, layerId } = animatedDoc();
    const inner = doc.layers[0];
    if (!inner) throw new Error();
    const group = createGroupLayer("G", [inner]);
    let d: KareDocument = { ...doc, layers: [group] };
    d = setLayerValues(d, group.id, { rotation: 45 }, 12).apply(d);
    d = setLayerValues(d, layerId, { x: 100 }, 12).apply(d);
    return d;
  }

  it("grubu alt katmanlarıyla, yeni kimliklerle ve '… copy' adıyla yapıştırır", () => {
    const doc = groupDoc();
    const source = doc.layers[0];
    if (!source) throw new Error();
    const clip = copyLayer(doc, source.id);
    if (!clip) throw new Error();
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const next = command.apply(doc);

    const names = flattenLayers(next.layers).map(({ layer, depth }) => `${depth}:${layer.name}`);
    expect(names).toEqual(["0:G", "1:Katman 1", "0:G copy", "1:Katman 1"]);
    const ids = flattenLayers(next.layers).map(({ layer }) => layer.id);
    expect(new Set(ids).size).toBe(4);
    expect(next.layers[1]?.id).toBe(layerId);
  });

  it("katman ve nokta animasyonları kopyayla birlikte gelir", () => {
    const doc = groupDoc();
    const clip = copyLayer(doc, doc.layers[0]?.id ?? "");
    if (!clip) throw new Error();
    const next = pasteLayer(doc, clip, null, 1).command.apply(doc);
    const scene = evaluate(next, 12).layers;
    // [G, iç, G copy, iç copy]: kopyalar aslıyla aynı dönüşümde.
    expect(scene[2]?.transform.rotation).toBe(45);
    expect(scene[3]?.transform.x).toBe(100);
    expect(Object.keys(next.animation.points)).toHaveLength(2);
  });
});
