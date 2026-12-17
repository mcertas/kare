import { describe, expect, it } from "vitest";
import {
  createDocument,
  createVectorLayer,
  refineEdges,
  setPointPositions,
  type KareDocument,
  type VectorLayer,
} from "../src";
import { shape } from "./fixtures";

// Uzun kenarlara nokta ekleme: az noktalı şekil kemiklerle yumuşakça bükülsün.

function square(): KareDocument {
  const layer: VectorLayer = {
    ...createVectorLayer("L"),
    id: "l",
    shapes: [
      shape(
        "s",
        [
          [0, 0],
          [100, 0],
          [100, 100],
          [0, 100],
        ],
        true,
      ),
    ],
  };
  return { ...createDocument(), layers: [layer] };
}

const points = (doc: KareDocument) =>
  (doc.layers[0] as VectorLayer).shapes[0]?.contours[0]?.points ?? [];

const refine = (doc: KareDocument, spacing: number, max = 64) =>
  refineEdges(doc, "l", spacing, max, "Add points");

describe("refineEdges", () => {
  it("uzun kenarları şekli bozmadan böler", () => {
    const doc = square();
    const command = refine(doc, 25);
    if (!command) throw new Error("bölünmedi");
    const next = command.apply(doc);
    // 100 birimlik her kenar 4 parçaya: 0, 25, 50, 75, 100.
    const top = points(next).filter((p) => p.y === 0);
    expect(top.map((p) => p.x).sort((a, b) => a - b)).toEqual([0, 25, 50, 75, 100]);
    expect(points(next)).toHaveLength(16);
    expect(command.label).toBe("Add points");
    expect(command.revert(next)).toEqual(doc);
  });

  it("kenar zaten kısaysa bir şey yapmaz; nokta sayısı sınırı aşılmaz", () => {
    expect(refine(square(), 200)).toBeNull();
    expect(points(refine(square(), 10, 6)?.apply(square()) ?? square())).toHaveLength(10);
  });

  it("anahtarlı noktaların kenarını bölmez (başka karelerde şekil bozulmasın)", () => {
    const doc = square();
    const first = points(doc)[0];
    if (!first) throw new Error("nokta yok");
    const animated = setPointPositions(doc, "l", new Map([[first.id, { x: 0, y: -10 }]]), 5).apply(
      doc,
    );
    const next = refine(animated, 25)?.apply(animated) ?? animated;
    // (0,0) anahtarlı: üst ve sol kenar bölünmez, öbür ikisi bölünür.
    expect(points(next).filter((p) => p.y === 0)).toHaveLength(2);
    expect(points(next)).toHaveLength(10);
  });
});
