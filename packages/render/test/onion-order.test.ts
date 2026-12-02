import {
  createDocument,
  createGroupLayer,
  createSwitchLayer,
  createVectorLayer,
  evaluate,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { splitSceneAt } from "../src";

// Onion skin hayaletleri etkin katmanın altına çizilir (v2.22): sahne etkin katmanın kök
// atasından bölünür.

function doc(): KareDocument {
  const drawing = { ...createVectorLayer("Frame 0"), id: "f0" };
  const flame = { ...createSwitchLayer("Flame", [drawing]), id: "flame" };
  const character = { ...createGroupLayer("Character", [flame]), id: "char" };
  const background = { ...createVectorLayer("Background"), id: "bg" };
  const top = { ...createVectorLayer("Top"), id: "top" };
  return { ...createDocument(), layers: [background, character, top] };
}

describe("splitSceneAt", () => {
  it("arka plan altta, etkin katmanın kökü ve üstündekiler üstte kalır", () => {
    const [below, above] = splitSceneAt(evaluate(doc(), 0), "f0");
    expect(below.layers.map((l) => l.id)).toEqual(["bg"]);
    expect(above.layers.map((l) => l.id)).toEqual(["char", "flame", "f0", "top"]);
  });

  it("bilinmeyen katmanda her şey üstte (hayaletler en altta, eskisi gibi)", () => {
    const scene = evaluate(doc(), 0);
    const [below, above] = splitSceneAt(scene, "yok");
    expect(below.layers).toEqual([]);
    expect(above.layers).toEqual(scene.layers);
  });
});
