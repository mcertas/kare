import { describe, expect, it } from "vitest";
import {
  createDocument,
  createVectorLayer,
  refineUnderBrush,
  setPointPositions,
  type KareDocument,
  type VectorLayer,
} from "../src";
import { shape } from "./fixtures";

// Liquify için fırçanın altındaki seyrek kenarlara nokta ekleme (v2.24).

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

describe("refineUnderBrush", () => {
  it("fırçanın değdiği uzun kenarı şekli bozmadan böler; uzaktaki kenara dokunmaz", () => {
    const doc = square();
    const command = refineUnderBrush(doc, "l", { x: 50, y: 0 }, 20, 25);
    if (!command) throw new Error("bölünmedi");
    const next = command.apply(doc);
    const top = points(next).filter((p) => p.y === 0);
    // 100 birimlik üst kenar 4 parçaya: 0, 25, 50, 75, 100.
    expect(top.map((p) => p.x).sort((a, b) => a - b)).toEqual([0, 25, 50, 75, 100]);
    // Alt kenar (y = 100) bölünmedi.
    expect(points(next).filter((p) => p.y === 100)).toHaveLength(2);
    expect(command.revert(next)).toEqual(doc);
  });

  it("kenar zaten sıksa ya da fırça uzaktaysa bir şey yapmaz", () => {
    expect(refineUnderBrush(square(), "l", { x: 50, y: 0 }, 20, 200)).toBeNull();
    expect(refineUnderBrush(square(), "l", { x: 50, y: 50 }, 10, 5)).toBeNull();
  });

  it("anahtarlı noktaların kenarını bölmez (başka karelerde şekil bozulmasın)", () => {
    const doc = square();
    const first = points(doc)[0];
    if (!first) throw new Error("nokta yok");
    const animated = setPointPositions(doc, "l", new Map([[first.id, { x: 0, y: -10 }]]), 5).apply(
      doc,
    );
    // Üst kenar (0,0)–(100,0) anahtarlı noktaya bağlı; yalnızca o kenara değen fırça.
    expect(refineUnderBrush(animated, "l", { x: 40, y: -12 }, 15, 10)).toBeNull();
  });
});
