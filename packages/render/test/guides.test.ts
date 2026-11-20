import {
  createDocument,
  createGroupLayer,
  createVectorLayer,
  evaluate,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { GUIDE_OPACITY, withGuides } from "../src";

function doc(): KareDocument {
  const inner = { ...createVectorLayer("Inner"), id: "inner", opacity: 0.8 };
  const group = { ...createGroupLayer("Sketch"), id: "group", guide: true, children: [inner] };
  const plain = { ...createVectorLayer("Plain"), id: "plain" };
  return { ...createDocument(), layers: [group, plain] };
}

describe("taslak katmanları çizimi (v1.14)", () => {
  it("çıktıda ve hayalette taslaklar atılır", () => {
    const scene = withGuides(evaluate(doc(), 0), true);
    expect(scene.layers.map((l) => l.id)).toEqual(["plain"]);
  });

  it("editörde taslaklar soluk, diğerleri aynen", () => {
    const original = evaluate(doc(), 0);
    const scene = withGuides(original, false);
    const opacity = new Map(scene.layers.map((l) => [l.id, l.opacity]));
    expect(opacity.get("group")).toBeCloseTo(GUIDE_OPACITY);
    expect(opacity.get("inner")).toBeCloseTo(0.8 * GUIDE_OPACITY);
    expect(opacity.get("plain")).toBe(1);
  });

  it("taslak yoksa sahne aynen döner", () => {
    const scene = evaluate({ ...createDocument() }, 0);
    expect(withGuides(scene, true)).toBe(scene);
  });
});
