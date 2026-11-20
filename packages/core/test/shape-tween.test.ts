import { describe, expect, it } from "vitest";
import {
  createShapeTween,
  evaluate,
  keyPointPositions,
  shapeTweenWarnings,
  type KareDocument,
  type PathPoint,
  type ResolvedShape,
  type Shape,
} from "../src";
import { docWithShapes, shape, shapesIn } from "./fixtures";

const square = (id: string, x = 0, y = 0, size = 100, style: Partial<Shape["style"]> = {}) =>
  shape(
    id,
    [
      [x, y],
      [x + size, y],
      [x + size, y + size],
      [x, y + size],
    ],
    true,
    { fill: "#ff0000", stroke: null, ...style },
  );

/** `n` otomatik noktalı daire. */
function circle(id: string, cx: number, cy: number, r: number, n = 8, style = {}): Shape {
  const base = shape(
    id,
    Array.from({ length: n }, (_, i): [number, number] => [
      cx + r * Math.cos((i / n) * 2 * Math.PI),
      cy + r * Math.sin((i / n) * 2 * Math.PI),
    ]),
    true,
    { fill: "#0000ff", stroke: null, ...style },
  );
  return {
    ...base,
    contours: base.contours.map((c) => ({
      ...c,
      points: c.points.map((p): PathPoint => ({ ...p, mode: "auto" })),
    })),
  };
}

const shapesAt = (doc: KareDocument, frame: number): readonly ResolvedShape[] => {
  const layer = evaluate(doc, frame).layers[0];
  return layer?.kind === "vector" ? layer.shapes : [];
};

const pointsOf = (s: ResolvedShape | Shape | undefined) =>
  s?.contours.flatMap((c) => c.points) ?? [];

function tween(from: Shape, to: Shape, toFrame = 12) {
  const { doc, layerId } = docWithShapes(from, to);
  const command = createShapeTween(doc, layerId, from.id, to.id, { fromFrame: 0, toFrame });
  return { doc, layerId, command, next: command.apply(doc) };
}

describe("şekil dönüşümü (v1.14)", () => {
  it("kareden daireye: başta kare, sonda daire; hedef şekil silinir", () => {
    const { next } = tween(square("a"), circle("b", 300, 50, 50));
    expect(shapesIn(next).map((s) => s.id)).toEqual(["a"]);

    // 0. kare: bütün noktalar karenin kenarında; dört köşe de var.
    const start = pointsOf(shapesAt(next, 0)[0]);
    expect(start.length).toBeGreaterThan(8);
    for (const p of start) {
      const onEdge =
        Math.min(Math.abs(p.x), Math.abs(p.x - 100), Math.abs(p.y), Math.abs(p.y - 100)) < 0.01;
      expect(onEdge).toBe(true);
    }
    for (const [cx, cy] of [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]) {
      expect(start.some((p) => Math.hypot(p.x - (cx as number), p.y - (cy as number)) < 0.01)).toBe(
        true,
      );
    }

    // 12. kare: bütün noktalar dairenin üstünde (örnekleme payıyla).
    const end = pointsOf(shapesAt(next, 12)[0]);
    for (const p of end) expect(Math.abs(Math.hypot(p.x - 300, p.y - 50) - 50)).toBeLessThan(1);

    // Arada ikisinin arasında.
    const mid = pointsOf(shapesAt(next, 6)[0]);
    const cx = mid.reduce((s, p) => s + p.x, 0) / mid.length;
    expect(cx).toBeGreaterThan(120);
    expect(cx).toBeLessThan(230);
  });

  it("yalnızca kaydırılmış şekilde her nokta aynı kadar kayar (burkulma yok)", () => {
    // Hedef aynı kare; noktaları başka köşeden ve ters yönde başlıyor.
    const moved = square("b", 200, 0);
    const reversed: Shape = {
      ...moved,
      contours: moved.contours.map((c) => {
        const [p0, p1, p2, p3] = c.points as [PathPoint, PathPoint, PathPoint, PathPoint];
        return { ...c, points: [p2, p1, p0, p3] };
      }),
    };
    const { next } = tween(square("a"), reversed);
    const start = pointsOf(shapesAt(next, 0)[0]);
    const end = pointsOf(shapesAt(next, 12)[0]);
    start.forEach((p, i) => {
      const q = end[i] as PathPoint;
      expect(q.x - p.x).toBeCloseTo(200, 1);
      expect(q.y - p.y).toBeCloseTo(0, 1);
    });
  });

  it("renkler farklıysa anahtarlanır; arada karışır", () => {
    const { next } = tween(square("a"), circle("b", 50, 50, 50));
    expect(shapesAt(next, 0)[0]?.style.fill).toBe("#ff0000");
    expect(shapesAt(next, 12)[0]?.style.fill).toBe("#0000ff");
    const mid = shapesAt(next, 6)[0]?.style.fill;
    expect(mid).not.toBe("#ff0000");
    expect(mid).not.toBe("#0000ff");
    expect(next.animation.shapes?.["b"]).toBeUndefined();
  });

  it("eşi olmayan kontur ortasından büyüyerek belirir", () => {
    const ring = square("b", 0, 0, 100);
    const hole = square("h", 40, 40, 20).contours[0];
    const to: Shape = { ...ring, contours: [...ring.contours, hole as Shape["contours"][number]] };
    const { next } = tween(square("a"), to);
    const [shaped] = shapesAt(next, 0);
    expect(shaped?.contours).toHaveLength(2);
    const small = shaped?.contours[1]?.points ?? [];
    // 0. karede tek noktaya toplanmış (deliğin ortası).
    for (const p of small) {
      expect(p.x).toBeCloseTo(50, 0);
      expect(p.y).toBeCloseTo(50, 0);
    }
    const later = shapesAt(next, 12)[0]?.contours[1]?.points ?? [];
    expect(Math.max(...later.map((p) => p.x)) - Math.min(...later.map((p) => p.x))).toBeCloseTo(
      20,
      0,
    );
  });

  it("açık çizgiler de dönüşür ve uçlar en yakın uca gider", () => {
    const a = shape(
      "a",
      [
        [0, 0],
        [100, 0],
      ],
      false,
      { stroke: "#000000", fill: null },
    );
    const b = shape(
      "b",
      [
        [100, 50],
        [50, 80],
        [0, 50],
      ],
      false,
      { stroke: "#000000", fill: null },
    );
    const { next } = tween(a, b);
    const end = pointsOf(shapesAt(next, 12)[0]);
    expect(end[0]?.x).toBeCloseTo(0, 1);
    expect(end.at(-1)?.x).toBeCloseTo(100, 1);
  });

  it("tek undo adımı; geri alınca iki şekil ve eski animasyon döner", () => {
    const { doc, command, next } = tween(square("a"), circle("b", 300, 50, 50));
    expect(command.label).toBe("Shape tween");
    expect(command.revert(next)).toEqual(doc);
  });

  it("aynı kare ya da aynı şekil hata verir", () => {
    const { doc, layerId } = docWithShapes(square("a"), circle("b", 0, 0, 10));
    expect(() => createShapeTween(doc, layerId, "a", "b", { fromFrame: 3, toFrame: 3 })).toThrow();
    expect(() => createShapeTween(doc, layerId, "a", "a", { fromFrame: 0, toFrame: 3 })).toThrow();
  });

  it("nokta anahtarı olan şekil için uyarır", () => {
    const { doc, layerId } = docWithShapes(square("a"), circle("b", 0, 0, 10));
    expect(shapeTweenWarnings(doc, layerId, "a", "b")).toEqual([]);
    const { animation } = keyPointPositions(
      doc,
      new Map([["a.p0", { x: 5, y: 5 }]]),
      new Map([["a.p0", { x: 0, y: 0 }]]),
      10,
    );
    const keyed = { ...doc, animation };
    expect(shapeTweenWarnings(keyed, layerId, "a", "b")).toHaveLength(1);
  });
});
