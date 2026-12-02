import { describe, expect, it } from "vitest";
import {
  addShape,
  createDocument,
  createPoint,
  createShape,
  evaluate,
  setPointPositions,
  type KareDocument,
  type ResolvedVectorLayer,
} from "../src";

// Kıpırdamayan çizimlerin önbelleği (kare kare paketi): aynı sonuç, daha az iş; canlandırma ve
// düzenleme önbelleği aşar.

function withCurve(): { doc: KareDocument; layerId: string; pointId: string } {
  const base = createDocument();
  const layerId = base.layers[0]?.id ?? "";
  const points = [
    { ...createPoint(0, 0), mode: "auto" as const },
    { ...createPoint(100, 50), mode: "auto" as const },
    { ...createPoint(200, 0), mode: "auto" as const },
  ];
  const doc = addShape(base, layerId, createShape(points)).apply(base);
  return { doc, layerId, pointId: points[1]?.id ?? "" };
}

const shapeAt = (doc: KareDocument, frame: number) => {
  const layer = evaluate(doc, frame).layers.find(
    (l): l is ResolvedVectorLayer => l.kind === "vector",
  );
  const shape = layer?.shapes[0];
  if (!shape) throw new Error("şekil yok");
  return shape;
};

describe("kıpırdamayan çizim önbelleği", () => {
  it("her karede aynı çözülmüş şekil nesnesi; kollar çözülmüş", () => {
    const { doc } = withCurve();
    const a = shapeAt(doc, 3);
    expect(shapeAt(doc, 40)).toBe(a);
    const middle = a.contours[0]?.points[1];
    expect(middle?.handleOut.x).toBeGreaterThan(0);
  });

  it("sonradan canlandırılan nokta önbelleğe takılmaz", () => {
    const { doc, layerId, pointId } = withCurve();
    shapeAt(doc, 10);
    const moved = setPointPositions(
      doc,
      layerId,
      new Map([[pointId, { x: 100, y: 120 }]]),
      10,
      "linear",
    ).apply(doc);
    expect(shapeAt(moved, 10).contours[0]?.points[1]).toMatchObject({ x: 100, y: 120 });
    expect(shapeAt(moved, 0).contours[0]?.points[1]).toMatchObject({ x: 100, y: 50 });
  });

  it("düzenlenen çizim yeni sonuç verir", () => {
    const { doc, layerId, pointId } = withCurve();
    shapeAt(doc, 0);
    const edited = setPointPositions(doc, layerId, new Map([[pointId, { x: 100, y: 80 }]])).apply(
      doc,
    );
    expect(shapeAt(edited, 5).contours[0]?.points[1]).toMatchObject({ x: 100, y: 80 });
  });
});
