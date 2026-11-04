import { describe, expect, it } from "vitest";
import {
  copyShapes,
  createPoint,
  createShape,
  deleteLayer,
  evaluate,
  mixColor,
  pasteShapes,
  setShapeStyle,
  type KareDocument,
  type ResolvedVectorLayer,
} from "../src";
import { docWithShapes, shapesIn } from "./fixtures";

const square = () => ({
  ...createShape(
    [
      createPoint(0, 0, "a"),
      createPoint(10, 0, "b"),
      createPoint(10, 10, "c"),
      createPoint(0, 10, "d"),
    ],
    { fill: "#000000", stroke: "#000000", strokeWidth: 2 },
    true,
  ),
  id: "s",
});

const shown = (doc: KareDocument, frame: number) => {
  const layer = evaluate(doc, frame).layers[0] as ResolvedVectorLayer;
  const shape = layer.shapes[0];
  if (!shape) throw new Error("şekil yok");
  return shape;
};

function animated() {
  const { doc, layerId } = docWithShapes(square());
  const ids = new Set(["s"]);
  let next = setShapeStyle(
    doc,
    layerId,
    ids,
    { fill: "#ff0000", strokeWidth: 10 },
    10,
    "linear",
  ).apply(doc);
  next = setShapeStyle(next, layerId, ids, { stroke: null }, 20, "linear").apply(next);
  return { doc: next, layerId };
}

describe("stillerin canlandırılması", () => {
  it("renkler RGB'de karışır", () => {
    expect(mixColor("#000000", "#ff8040", 0.5)).toBe("#804020");
  });

  it("0. kare dışında stil değişikliği anahtar yazar; 0. karede kayıtlı değer değişir", () => {
    const { doc } = animated();
    expect(shapesIn(doc)[0]?.style.fill).toBe("#000000");
    expect(doc.animation.shapes?.["s"]?.fill?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "#000000"],
      [10, "#ff0000"],
    ]);
    const plain = docWithShapes(square());
    const base = setShapeStyle(plain.doc, plain.layerId, new Set(["s"]), { fill: "#00ff00" }).apply(
      plain.doc,
    );
    expect(shapesIn(base)[0]?.style.fill).toBe("#00ff00");
    expect(base.animation.shapes).toBeUndefined();
  });

  it("evaluate stili karede çözer: renk karışır, kalınlık değişir, 'none' çizgiyi kapatır", () => {
    const { doc } = animated();
    expect(shown(doc, 5).style).toMatchObject({ fill: "#800000", strokeWidth: 6 });
    expect(shown(doc, 10).style.fill).toBe("#ff0000");
    expect(shown(doc, 19).style.stroke).toBe("#000000");
    expect(shown(doc, 20).style.stroke).toBeNull();
  });

  it("şekil kopyalanınca stil kanalları da gelir; katman silinince kanallar gider", () => {
    const { doc, layerId } = animated();
    const clip = copyShapes(doc, layerId, new Set(["s"]));
    const pasted = pasteShapes(doc, layerId, clip).command.apply(doc);
    const copy = shapesIn(pasted)[1];
    expect(copy && pasted.animation.shapes?.[copy.id]?.fill?.keys).toHaveLength(2);
    expect(deleteLayer(doc, layerId).apply(doc).animation.shapes).toBeUndefined();
  });
});

describe("vektör titremesi", () => {
  it("aynı kare aynı sonucu verir; dilim değişince değişir; miktarı aşmaz", () => {
    const { doc, layerId } = docWithShapes(square());
    const wobbly = setShapeStyle(doc, layerId, new Set(["s"]), {
      wobble: { amount: 3, every: 2 },
    }).apply(doc);
    const at = (frame: number) => shown(wobbly, frame).contours[0]?.points[0];
    expect(at(4)).toEqual(at(4));
    expect(at(4)).toEqual(at(5));
    expect(at(4)).not.toEqual(at(6));
    const p = at(7);
    expect(Math.hypot((p?.x ?? 0) - 0, (p?.y ?? 0) - 0)).toBeLessThanOrEqual(3);
    expect(shown(doc, 4).contours[0]?.points[0]).toMatchObject({ x: 0, y: 0 });
  });
});
