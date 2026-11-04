import { describe, expect, it } from "vitest";
import {
  brushStamps,
  createPoint,
  createShape,
  hasVariableWidth,
  setPointWidths,
  strokeBrush,
  strokeOutline,
  widthAt,
  type Contour,
} from "../src";
import { docWithShapes, shapesIn } from "./fixtures";

const line = (widths: [number?, number?]): Contour => ({
  id: "c",
  closed: false,
  points: [
    { ...createPoint(0, 0, "a"), ...(widths[0] === undefined ? {} : { width: widths[0] }) },
    { ...createPoint(100, 0, "b"), ...(widths[1] === undefined ? {} : { width: widths[1] }) },
  ],
});

/** Çokgenin y yönündeki genişliği `x` dikey çizgisinde. */
function thicknessAt(polygon: readonly { x: number; y: number }[], x: number): number {
  const ys: number[] = [];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length] ?? a;
    if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x)
      ys.push(a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
  });
  return Math.max(...ys) - Math.min(...ys);
}

describe("değişken çizgi kalınlığı", () => {
  it("kalınlık yoksa 1; yalnızca farklı kalınlık değişken sayılır", () => {
    expect(hasVariableWidth(line([]))).toBe(false);
    expect(hasVariableWidth(line([1, 1]))).toBe(false);
    expect(hasVariableWidth(line([2, 1]))).toBe(true);
  });

  it("kalınlık iki nokta arasında yumuşakça değişir", () => {
    const c = line([1, 3]);
    expect(widthAt(c, 0, 0)).toBe(1);
    expect(widthAt(c, 0, 1)).toBe(3);
    expect(widthAt(c, 0, 0.5)).toBeCloseTo(2, 9);
    // Smoothstep: uçlarda yavaş değişir.
    expect(widthAt(c, 0, 0.1)).toBeLessThan(1.2);
  });

  it("açık çizginin dış hattı noktalardaki kalınlığı izler, uçları yuvarlak", () => {
    const [outline] = strokeOutline(line([1, 3]), 10);
    if (!outline) throw new Error("dış hat yok");
    expect(thicknessAt(outline, 1)).toBeCloseTo(10, 0);
    expect(thicknessAt(outline, 99)).toBeCloseTo(30, 0);
    // Yuvarlak uç çizginin ucundan yarı kalınlık kadar taşar.
    expect(Math.max(...outline.map((p) => p.x))).toBeCloseTo(115, 0);
    expect(Math.min(...outline.map((p) => p.x))).toBeCloseTo(-5, 0);
  });

  it("kapalı konturda dış ve iç kenar (halka)", () => {
    const square: Contour = {
      id: "s",
      closed: true,
      points: [
        { ...createPoint(0, 0), width: 2 },
        createPoint(100, 0),
        createPoint(100, 100),
        createPoint(0, 100),
      ],
    };
    expect(strokeOutline(square, 4)).toHaveLength(2);
  });

  it("fırça damgaları noktalardaki kalınlıkla büyür", () => {
    const brush = strokeBrush("builtin:soft-round");
    if (!brush) throw new Error("fırça yok");
    const settings = { ...brush.settings, sizeJitter: 0, scatter: 0, taperStart: 0, taperEnd: 0 };
    const stamps = brushStamps([line([1, 3])], 10, settings, "s");
    expect(stamps[0]?.size).toBeCloseTo(10, 6);
    expect(stamps.at(-1)?.size).toBeCloseTo(30, 0);
  });

  it("kalınlık komutu 1'i kayıttan siler, geri alınır", () => {
    const shape = createShape([createPoint(0, 0, "p0"), createPoint(50, 0, "p1")]);
    const { doc, layerId } = docWithShapes(shape);
    const wide = setPointWidths(doc, layerId, new Map([["p0", 2.5]])).apply(doc);
    expect(shapesIn(wide)[0]?.contours[0]?.points[0]?.width).toBe(2.5);
    const back = setPointWidths(wide, layerId, new Map([["p0", 1]])).apply(wide);
    expect(shapesIn(back)[0]?.contours[0]?.points[0]).not.toHaveProperty("width");
  });
});
