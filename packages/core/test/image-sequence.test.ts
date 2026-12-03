import { describe, expect, it } from "vitest";
import {
  createDocument,
  findLayer,
  IDENTITY_TRANSFORM,
  importRasterSequence,
  rasterDrawingAt,
  type KareDocument,
} from "../src";

// Resim dizisi içe aktarma (v2.23): kaba çizimden temize çekmek için raster katmanı.

const sources = [
  "data:image/png;base64,AA==",
  "data:image/png;base64,BB==",
  "data:image/png;base64,CC==",
];

function run(doc: KareDocument, startFrame: number, hold: number) {
  return importRasterSequence(doc, {
    name: "Rough",
    width: 64,
    height: 32,
    sources,
    startFrame,
    hold,
    parentId: null,
    index: doc.layers.length,
    transform: IDENTITY_TRANSFORM,
    guide: true,
  });
}

const srcAt = (doc: KareDocument, layerId: string, frame: number) => {
  const layer = findLayer(doc, layerId);
  const id = rasterDrawingAt(doc, layerId, frame);
  return layer?.type === "raster" ? layer.drawings.find((d) => d.id === id)?.src : undefined;
};

describe("resim dizisi", () => {
  it("her resim kendi karesinde başlar ve bir sonrakine kadar görünür; tek undo adımı", () => {
    const doc = createDocument({ duration: 48 });
    const { command, layerId, endFrame } = run(doc, 0, 2);
    const next = command.apply(doc);
    expect([0, 1, 2, 3, 4, 5].map((f) => srcAt(next, layerId, f))).toEqual([
      sources[0],
      sources[0],
      sources[1],
      sources[1],
      sources[2],
      sources[2],
    ]);
    expect(endFrame).toBe(6);
    const layer = findLayer(next, layerId);
    expect(layer).toMatchObject({ type: "raster", width: 64, height: 32, guide: true });
    expect(command.revert(next)).toEqual(doc);
  });

  it("başlangıçtan önce boş çizim görünür; dizi uzunsa belge uzar", () => {
    const doc = createDocument({ duration: 10 });
    const { command, layerId } = run(doc, 8, 1);
    const next = command.apply(doc);
    expect(srcAt(next, layerId, 7)).toBe("");
    expect(srcAt(next, layerId, 8)).toBe(sources[0]);
    expect(srcAt(next, layerId, 10)).toBe(sources[2]);
    expect(next.meta.duration).toBe(11);
    expect(command.revert(next).meta.duration).toBe(10);
  });
});
