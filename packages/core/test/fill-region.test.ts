import { pointInPolygons } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { contourPolygon, fillArea, findFillArea, type Contour, type Shape } from "../src";
import { docWithShapes, shape, shapesIn } from "./fixtures";

const OPTIONS = { cellSize: 1, gap: 0 };
const line = { fill: null, stroke: "#000000", strokeWidth: 4 };

/** 0–100 karesinin dış hattı (çizgi, dolgu yok). */
const outline = (id = "box") =>
  shape(
    id,
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    true,
    line,
  );

const bounds = (contours: readonly Contour[]) => {
  const pts = contours.flatMap((c) => c.points);
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
};

const inside = (contours: readonly Contour[], x: number, y: number) =>
  pointInPolygons(
    contours.map((c) => contourPolygon(c)),
    { x, y },
    "evenodd",
  );

describe("boşluk kapatan kova: alan bulma", () => {
  it("kapalı çizginin içini bulur ve çizginin altına biraz girer", () => {
    const area = findFillArea([outline()], { x: 50, y: 50 }, OPTIONS);
    expect(area).not.toBeNull();
    const b = bounds(area?.contours ?? []);
    // Çizginin iç kenarı 2'de; dolgu bir hücre içeri girer ama dış kenarı (−2) aşmaz.
    expect(b.minX).toBeGreaterThan(-1);
    expect(b.minX).toBeLessThan(2);
    expect(b.maxX).toBeGreaterThan(98);
    expect(b.maxX).toBeLessThan(101);
    expect(inside(area?.contours ?? [], 50, 50)).toBe(true);
    expect(area?.belowShapeId).toBe("box");
  });

  it("dışarıya ya da açık bir alana tıklanırsa bir şey bulmaz", () => {
    expect(findFillArea([outline()], { x: 150, y: 50 }, OPTIONS)).toBeNull();
    const open = shape(
      "l",
      [
        [0, 0],
        [100, 0],
        [100, 100],
      ],
      false,
      line,
    );
    expect(findFillArea([open], { x: 80, y: 20 }, OPTIONS)).toBeNull();
    expect(findFillArea([], { x: 0, y: 0 }, OPTIONS)).toBeNull();
  });

  it("çizginin üstüne tıklanırsa bir şey bulmaz", () => {
    expect(findFillArea([outline()], { x: 0, y: 50 }, OPTIONS)).toBeNull();
  });

  // Sol kenarda 0–20 arası açık: 16 birimlik boşluk (uçlar yuvarlak, 2 yarıçaplı).
  const gapped = shape(
    "g",
    [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 20],
    ],
    false,
    line,
  );

  it("boşluk payı yetmiyorsa açık sayar, yetiyorsa kapatır", () => {
    expect(findFillArea([gapped], { x: 50, y: 50 }, OPTIONS)).toBeNull();
    expect(findFillArea([gapped], { x: 50, y: 50 }, { cellSize: 1, gap: 10 })).toBeNull();
    const area = findFillArea([gapped], { x: 50, y: 50 }, { cellSize: 1, gap: 20 });
    expect(area).not.toBeNull();
    const b = bounds(area?.contours ?? []);
    // Boşluktan dışarı en çok payın yarısı kadar taşar; sağda çizginin dışına çıkmaz.
    expect(b.minX).toBeGreaterThan(-12);
    expect(b.maxX).toBeLessThan(101);
    expect(b.minY).toBeGreaterThan(-1);
    expect(inside(area?.contours ?? [], 50, 50)).toBe(true);
  });

  it("boşluk payı ince bir duvarın öbür yanına geçmez", () => {
    // Karenin ortasında dikey bir çizgi: sol yarıya tıklanınca sağ yarı dolmamalı.
    const divider = shape(
      "d",
      [
        [50, 0],
        [50, 100],
      ],
      false,
      { ...line, strokeWidth: 2 },
    );
    const area = findFillArea([outline(), divider], { x: 25, y: 50 }, { cellSize: 1, gap: 20 });
    expect(area).not.toBeNull();
    expect(bounds(area?.contours ?? []).maxX).toBeLessThan(52);
  });

  it("içerideki şekiller delik olarak kalır", () => {
    const island = shape(
      "i",
      [
        [40, 40],
        [60, 40],
        [60, 60],
        [40, 60],
      ],
      true,
      { fill: "#ff0000", stroke: null },
    );
    const area = findFillArea([outline(), island], { x: 10, y: 10 }, OPTIONS);
    expect(area?.contours.length).toBe(2);
    expect(inside(area?.contours ?? [], 10, 10)).toBe(true);
    expect(inside(area?.contours ?? [], 50, 50)).toBe(false);
    // Ada da alana değer ama kutu daha altta.
    expect(area?.belowShapeId).toBe("box");
  });

  it("büyük alanlarda hücreleri büyütür", () => {
    const area = findFillArea(
      [outline()],
      { x: 50, y: 50 },
      { cellSize: 0.01, gap: 0, maxCells: 20_000 },
    );
    expect(area).not.toBeNull();
    expect(inside(area?.contours ?? [], 50, 50)).toBe(true);
  });
});

describe("boşluk kapatan kova: komut", () => {
  const extra: Shape = shape(
    "x",
    [
      [200, 200],
      [220, 200],
    ],
    false,
    line,
  );

  it("yeni şekli alana değen en alttaki şeklin altına koyar; geri alınabilir", () => {
    const { doc, layerId } = docWithShapes(extra, outline());
    const command = fillArea(doc, layerId, { x: 50, y: 50 }, "#00ff00", OPTIONS);
    expect(command?.label).toBe("Fill");
    const next = command?.apply(doc) ?? doc;
    const shapes = shapesIn(next);
    expect(shapes.map((s) => s.id)).toEqual(["x", expect.any(String), "box"]);
    expect(shapes[1]?.style).toMatchObject({ fill: "#00ff00", stroke: null, fillRule: "evenodd" });
    expect(shapesIn(command?.revert(next) ?? next).map((s) => s.id)).toEqual(["x", "box"]);
  });

  it("kapalı alan yoksa komut vermez", () => {
    const { doc, layerId } = docWithShapes(extra);
    expect(fillArea(doc, layerId, { x: 50, y: 50 }, "#00ff00", OPTIONS)).toBeNull();
  });
});
