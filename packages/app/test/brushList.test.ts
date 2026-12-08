import {
  createDocument,
  createDocumentBrush,
  DEFAULT_BRUSH_SETTINGS,
  DEFAULT_DUAL,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import {
  libraryBrushInProject,
  libraryPreviewDoc,
  libraryPreviewId,
  matchesBrush,
  splitHelperBrushes,
} from "../src/brushList";
import { isBrushImageFile, isBrushSetFile } from "../src/brushImportFlow";
import { BRUSH_PRESETS } from "../src/brushPresets";
import type { LibraryBrush } from "../src/brushLibrary";

describe("Fırçalar panelinin listeleri (v2.26)", () => {
  it("başka fırçanın ikinci ucu olan fırçalar ayrılır", () => {
    const tip = createDocumentBrush("Grass (dual tip)", "data:,", 4, 4);
    const grass = {
      ...createDocumentBrush("Grass", "data:,", 4, 4),
      defaults: { ...DEFAULT_BRUSH_SETTINGS, dual: { ...DEFAULT_DUAL, brushId: tip.id } },
    };
    const leaf = createDocumentBrush("Leaf", "data:,", 4, 4);
    const { main, helpers } = splitHelperBrushes([tip, grass, leaf]);
    expect(main.map((b) => b.name)).toEqual(["Grass", "Leaf"]);
    expect(helpers.map((b) => b.name)).toEqual(["Grass (dual tip)"]);
  });

  it("ad araması büyük/küçük harf ve boşluk gözetmez", () => {
    expect(matchesBrush("Soft Sketch", " sketch ")).toBe(true);
    expect(matchesBrush("Soft Sketch", "ink")).toBe(false);
    expect(matchesBrush("Anything", "  ")).toBe(true);
  });

  it("kütüphane fırçaları projeye girmeden önizlenir; projede olan işaretlenir", () => {
    const entry: LibraryBrush = {
      id: "cloud",
      name: "Cloud",
      source: "Kenney",
      tip: "cloud.png",
      width: 64,
      height: 64,
      settings: {
        ...DEFAULT_BRUSH_SETTINGS,
        grain: { textureId: "x", mode: "paper", scale: 1, depth: 0.5, invert: false },
      },
      grain: { file: "paper.png", width: 32, height: 32, name: "Paper" },
    };
    const doc: KareDocument = createDocument();
    const preview = libraryPreviewDoc(doc, [entry], "/lib/");
    const brush = preview.brushes.find((b) => b.id === libraryPreviewId(entry));
    expect(brush?.src).toBe("/lib/cloud.png");
    expect(brush?.defaults.grain?.textureId).toBe("library-grain:cloud");
    expect(preview.textures?.[0]?.src).toBe("/lib/paper.png");
    // Asıl doküman değişmez.
    expect(doc.brushes).toEqual([]);
    expect(libraryBrushInProject(doc, entry)).toBeUndefined();
    const added = { ...doc, brushes: [createDocumentBrush("Cloud", "data:,", 4, 4)] };
    expect(libraryBrushInProject(added, entry)?.name).toBe("Cloud");
  });

  it("fırça dosyaları uzantıdan tanınır", () => {
    expect(isBrushSetFile("Set.ABR")).toBe(true);
    expect(isBrushSetFile("one.brush")).toBe(true);
    expect(isBrushSetFile("many.brushset")).toBe(true);
    expect(isBrushSetFile("scene.kare")).toBe(false);
    expect(isBrushImageFile({ name: "tip.png", type: "" })).toBe(true);
    expect(isBrushImageFile({ name: "x", type: "image/webp" })).toBe(true);
    expect(isBrushImageFile({ name: "a.psd", type: "" })).toBe(false);
  });

  it("hazır ayarlar yerleşik uçlarla ve tekil kimliklerle", () => {
    const ids = BRUSH_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of BRUSH_PRESETS) expect(preset.brushId).toMatch(/^builtin:/);
  });
});
