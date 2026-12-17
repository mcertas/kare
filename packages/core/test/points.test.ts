import { describe, expect, it } from "vitest";
import { createPoint, createShape, simplifyShapes, simplifyTolerance, weldPoints } from "../src";
import { docWithShapes, shapesIn } from "./fixtures";

const line = (id: string, coords: [number, number][]) => ({
  ...createShape(coords.map(([x, y], i) => createPoint(x, y, `${id}${i}`))),
  id,
});

describe("Weld", () => {
  it("aynı çizginin iki ucu kaynaşınca şekil kapanır", () => {
    const { doc, layerId } = docWithShapes(
      line("a", [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ]),
    );
    const command = weldPoints(doc, layerId, "a3", "a0");
    const contour = command && shapesIn(command.apply(doc))[0]?.contours[0];
    expect(contour?.closed).toBe(true);
    expect(contour?.points.map((p) => p.id)).toEqual(["a0", "a1", "a2"]);
  });

  it("iki çizginin uçları tek çizgide birleşir; diğer şekil kalkar", () => {
    const { doc, layerId } = docWithShapes(
      line("a", [
        [0, 0],
        [100, 0],
      ]),
      line("b", [
        [200, 0],
        [100, 0],
      ]),
    );
    const command = weldPoints(doc, layerId, "b1", "a1");
    const shapes = command ? shapesIn(command.apply(doc)) : [];
    expect(shapes).toHaveLength(1);
    expect(shapes[0]?.contours[0]?.points.map((p) => p.id)).toEqual(["a0", "a1", "b0"]);
  });

  it("uç olmayan noktalar kaynaşmaz", () => {
    const { doc, layerId } = docWithShapes(
      line("a", [
        [0, 0],
        [50, 0],
        [100, 0],
      ]),
      line("b", [
        [0, 50],
        [100, 50],
      ]),
    );
    expect(weldPoints(doc, layerId, "a1", "b0")).toBeNull();
  });
});

describe("Simplify", () => {
  it("düz bir çizgideki gereksiz noktaları atar; uçlar ve kollu noktalar kalır", () => {
    const coords: [number, number][] = Array.from({ length: 11 }, (_, i) => [
      i * 10,
      i % 2 ? 0.5 : 0,
    ]);
    const shape = line("s", coords);
    const curved = {
      ...shape,
      contours: shape.contours.map((c) => ({
        ...c,
        points: c.points.map((p, i) =>
          i === 5 ? { ...p, mode: "smooth" as const, handleOut: { x: 5, y: 5 } } : p,
        ),
      })),
    };
    const { doc, layerId } = docWithShapes(curved);
    const next = simplifyShapes(doc, layerId, new Set(["s"]), 2).apply(doc);
    expect(shapesIn(next)[0]?.contours[0]?.points.map((p) => p.id)).toEqual(["s0", "s5", "s10"]);
  });

  it("atılan noktaların kanalları silinir", () => {
    const { doc, layerId } = docWithShapes(
      line("s", [
        [0, 0],
        [50, 0.1],
        [100, 0],
      ]),
    );
    const keyed = {
      ...doc,
      animation: {
        ...doc.animation,
        points: { s1: { keys: [{ frame: 0, value: { x: 50, y: 0 }, interpolation: "linear" }] } },
      },
    };
    const next = simplifyShapes(keyed, layerId, new Set(["s"]), 1).apply(keyed);
    expect(next.animation.points["s1"]).toBeUndefined();
  });
});

describe("Simplify gücü (ADR 0087)", () => {
  it("tolerans şeklin boyuyla orantılı; ince kapalı şekil en yüksek güçte çökmez", () => {
    const points = [
      ...Array.from({ length: 20 }, (_, i) => createPoint(i * 10, i % 2 ? 1 : 0)),
      ...Array.from({ length: 20 }, (_, i) => createPoint(190 - i * 10, 8)),
    ];
    const shape = { ...createShape(points, {}, true), id: "thin" };
    const big = createShape(
      points.map((p) => ({ ...p, x: p.x * 3, y: p.y * 3 })),
      {},
      true,
    );
    expect(simplifyTolerance(big, 40)).toBeCloseTo(simplifyTolerance(shape, 40) * 3);
    expect(simplifyTolerance(shape, 0)).toBe(0);
    const { doc, layerId } = docWithShapes(shape);
    const next = simplifyShapes(doc, layerId, new Set(["thin"]), (s) =>
      simplifyTolerance(s, 100),
    ).apply(doc);
    const kept = shapesIn(next)[0]?.contours[0]?.points.length;
    expect(kept).toBeGreaterThanOrEqual(3);
    expect(kept).toBeLessThan(10);
  });
});
