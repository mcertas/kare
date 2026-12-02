import { describe, expect, it } from "vitest";
import {
  addRasterDrawing,
  createDocument,
  createRasterLayer,
  createSwitchLayer,
  createVectorLayer,
  onionSkin,
  rasterDrawingAt,
  setSwitchChild,
  type KareDocument,
} from "../src";

// Onion skin seçenekleri (v2.22): çizimlere göre sayma ve bütün katmanlar.

/** Ağız switch'i: 0–3 "o", 4–5 "a", 6'dan sonra "e". */
function mouth(): KareDocument {
  const children = ["a", "e", "o"].map((id) => ({ ...createVectorLayer(id.toUpperCase()), id }));
  let doc: KareDocument = {
    ...createDocument(),
    layers: [
      { ...createSwitchLayer("Ağız", children), id: "agiz" },
      { ...createVectorLayer("Arka"), id: "arka" },
    ],
  };
  doc = setSwitchChild(doc, "agiz", "a", 4).apply(doc);
  return setSwitchChild(doc, "agiz", "e", 6).apply(doc);
}

const shown = (frames: ReturnType<typeof onionSkin>) =>
  frames.map((f) => ({
    offset: f.offset,
    frame: f.frame,
    drawing: f.scene.layers.find((l) => l.visible && l.parentId === "agiz")?.id,
  }));

describe("onion skin: çizimlere göre", () => {
  it("komşu çizimler kaç kare sürerse sürsün sayılır; en yakın göründükleri kare", () => {
    expect(shown(onionSkin(mouth(), 10, "e", 2, { mode: "drawings" }))).toEqual([
      { offset: -2, frame: 3, drawing: "o" },
      { offset: -1, frame: 5, drawing: "a" },
    ]);
    expect(shown(onionSkin(mouth(), 5, "a", 2, { mode: "drawings" }))).toEqual([
      { offset: -1, frame: 3, drawing: "o" },
      { offset: 1, frame: 6, drawing: "e" },
    ]);
  });

  it("raster katmanında da çizimler sayılır", () => {
    let doc: KareDocument = { ...createDocument(), layers: [] };
    const raster = { ...createRasterLayer("Ham", doc.meta), id: "ham" };
    doc = { ...doc, layers: [raster] };
    for (const frame of [0, 3, 8]) doc = addRasterDrawing(doc, "ham", frame).command.apply(doc);
    const frames = onionSkin(doc, 9, "ham", 2, { mode: "drawings" });
    expect(frames.map((f) => f.frame)).toEqual([2, 7]);
    expect(frames.map((f) => rasterDrawingAt(doc, "ham", f.frame))).toEqual([
      rasterDrawingAt(doc, "ham", 0),
      rasterDrawingAt(doc, "ham", 3),
    ]);
  });

  it("çizim kavramı olmayan katmanda kareler gibi çalışır", () => {
    const frames = onionSkin(mouth(), 5, "arka", 1, { mode: "drawings" });
    expect(frames.map((f) => f.offset)).toEqual([-1, 1]);
  });
});

describe("onion skin: katmanlar", () => {
  it("varsayılan yalnızca etkin katman; 'all' bütün katmanları içerir", () => {
    const only = onionSkin(mouth(), 5, "a", 1);
    expect(only[0]?.scene.layers.some((l) => l.id === "arka")).toBe(false);
    const all = onionSkin(mouth(), 5, "a", 1, { layers: "all" });
    expect(all[0]?.scene.layers.some((l) => l.id === "arka")).toBe(true);
  });
});
