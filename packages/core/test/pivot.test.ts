import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  addShape,
  centerLayerPivot,
  centeredTransform,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  layerMatrix,
  setLayerValues,
  updateLayer,
  type KareDocument,
} from "../src";

/** Yeni katman: pivot sayfa ortasında (uygulamadaki gibi). */
function doc(): KareDocument {
  const base = createDocument();
  const layer = { ...createVectorLayer("Box"), id: "box", transform: centeredTransform(base.meta) };
  return { ...base, layers: [layer] };
}

const square = () =>
  createShape(
    [createPoint(100, 800), createPoint(200, 800), createPoint(200, 900), createPoint(100, 900)],
    {},
    true,
  );

describe("pivot", () => {
  it("boş katmana ilk çizimde pivot çizimin ortasına gelir; geri alınır", () => {
    const base = doc();
    const command = addShape(base, "box", square());
    const d = command.apply(base);
    expect(d.layers[0]?.transform).toMatchObject({ pivotX: 150, pivotY: 850, x: 0, y: 0 });
    expect(command.revert(d)).toEqual(base);
    // İkinci çizim pivotu değiştirmez.
    const more = addShape(d, "box", createShape([createPoint(0, 0), createPoint(10, 0)]));
    expect(more.apply(d).layers[0]?.transform.pivotX).toBe(150);
  });

  it("döndürülmüş katmanda ilk çizim pivotu değiştirmez", () => {
    const base = doc();
    const turned = updateLayer(base, "box", {
      transform: { ...centeredTransform(base.meta), rotation: 30 },
    }).apply(base);
    const d = addShape(turned, "box", square()).apply(turned);
    expect(d.layers[0]?.transform.pivotX).toBe(960);
  });

  it("Center pivot katmanı yerinde tutar; canlandırılmış katmanda hata", () => {
    const base = doc();
    // Pivot ortadayken çizilmiş ve döndürülmüş katman.
    const drawn = {
      ...base,
      layers: [
        {
          ...createVectorLayer("Box"),
          id: "box",
          shapes: [square()],
          transform: { ...centeredTransform(base.meta), rotation: 45, scaleX: 2, scaleY: 2 },
        },
      ],
    };
    const corner = (d: KareDocument) => {
      const layer = d.layers[0];
      if (!layer) throw new Error();
      const p = transformPoint(layerMatrix(layer.transform), { x: 100, y: 800 });
      return { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
    };
    const centered = centerLayerPivot(drawn, "box").apply(drawn);
    expect(centered.layers[0]?.transform).toMatchObject({ pivotX: 150, pivotY: 850 });
    expect(corner(centered)).toEqual(corner(drawn));
    const animated = setLayerValues(drawn, "box", { x: 10 }, 5, "Move", "linear").apply(drawn);
    expect(() => centerLayerPivot(animated, "box")).toThrow();
    expect(evaluate(centered, 0).layers[0]?.transform.pivotX).toBe(150);
  });
});
