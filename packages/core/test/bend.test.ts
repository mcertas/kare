import { describe, expect, it } from "vitest";
import {
  createBone,
  createBoneLayer,
  createDocument,
  createVectorLayer,
  flexiBindLayer,
  refineForBones,
  type KareDocument,
  type VectorLayer,
} from "../src";
import { shape } from "./fixtures";

// Az noktalı çizim dirsekten bükülmez (ADR 0085): kenarlara nokta eklenir.

function arm(bones: number): KareDocument {
  const drawing: VectorLayer = {
    ...createVectorLayer("Arm"),
    id: "arm",
    shapes: [
      shape(
        "s",
        [
          [0, -10],
          [200, -10],
          [200, 10],
          [0, 10],
        ],
        true,
      ),
    ],
  };
  const rig = {
    ...createBoneLayer("Rig", [drawing]),
    id: "rig",
    bones: Array.from({ length: bones }, (_, i) =>
      createBone({ length: 200 / bones, parentId: i === 0 ? null : "b0", x: i * 100 }, `b${i}`),
    ),
  };
  return { ...createDocument(), layers: [rig] };
}

const count = (doc: KareDocument) => {
  const rig = doc.layers[0];
  const layer = rig?.type === "bone" ? (rig.children[0] as VectorLayer) : undefined;
  return layer?.shapes[0]?.contours[0]?.points.length;
};

describe("bükülme için nokta ekleme", () => {
  it("esnek bağlı uzun kenarı böler, ikinci kez gerekmez", () => {
    const free = arm(2);
    expect(refineForBones(free, "arm")).toBeNull();
    const bound = flexiBindLayer(free, "arm", null).apply(free);
    const command = refineForBones(bound, "arm");
    if (!command) throw new Error("bölünmedi");
    const next = command.apply(bound);
    // İki uzun kenar (200) kemik boyunun üçte birine (33): altışar parça.
    expect(count(next)).toBe(4 + 2 * 5);
    expect(command.revert(next)).toEqual(bound);
    expect(refineForBones(next, "arm")).toBeNull();
  });

  it("tek kemikte bükülecek eklem yoktur", () => {
    const doc = arm(1);
    expect(refineForBones(flexiBindLayer(doc, "arm", null).apply(doc), "arm")).toBeNull();
  });
});
