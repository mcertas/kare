import { describe, expect, it } from "vitest";
import {
  addLayer,
  addRasterDrawing,
  copyLayer,
  createDocument,
  createRasterLayer,
  deleteRasterDrawing,
  evaluate,
  FORMAT_VERSION,
  paintRaster,
  pasteLayer,
  rasterDrawingAt,
  type KareDocument,
  type RasterLayer,
} from "../src";

function docWithRaster(): { doc: KareDocument; layer: RasterLayer } {
  const base = createDocument({ width: 200, height: 100 });
  const layer = createRasterLayer("Paint", base.meta);
  return { doc: addLayer(base, layer, null, 1).apply(base), layer };
}

const imageAt = (doc: KareDocument, layerId: string, frame: number) => {
  const resolved = evaluate(doc, frame).layers.find((l) => l.id === layerId);
  if (resolved?.kind !== "image") throw new Error("raster çözülmedi");
  return resolved;
};

const rasterOf = (doc: KareDocument, id: string) => {
  const layer = doc.layers.find((l) => l.id === id);
  if (layer?.type !== "raster") throw new Error("raster yok");
  return layer;
};

describe("raster katmanı (v2.0)", () => {
  it("format 9 ve sonrası; yeni katman sayfa boyunda, tek boş çizimle", () => {
    expect(FORMAT_VERSION).toBeGreaterThanOrEqual(9);
    const { doc, layer } = docWithRaster();
    expect(layer).toMatchObject({ type: "raster", width: 200, height: 100 });
    expect(layer.drawings).toHaveLength(1);
    expect(layer.current).toBe(layer.drawings[0]?.id);
    const resolved = imageAt(doc, layer.id, 0);
    expect(resolved).toMatchObject({ src: "", width: 200, height: 100 });
    expect(resolved.drawingId).toBe(layer.current);
  });

  it("boyamak görünen çizimin resmini değiştirir; geri alınır", () => {
    const { doc, layer } = docWithRaster();
    const drawingId = rasterDrawingAt(doc, layer.id, 0);
    const command = paintRaster(doc, layer.id, drawingId, "data:image/png;base64,AAAA");
    expect(command.label).toBe("Paint");
    const next = command.apply(doc);
    expect(imageAt(next, layer.id, 0).src).toBe("data:image/png;base64,AAAA");
    expect(command.revert(next)).toEqual(doc);
  });

  it("kare kare: yeni çizim o kareden itibaren görünür, öncesi eski çizimi gösterir", () => {
    const { doc, layer } = docWithRaster();
    const painted = paintRaster(doc, layer.id, layer.current, "data:a").apply(doc);
    const { command, drawingId } = addRasterDrawing(painted, layer.id, 10);
    const next = command.apply(painted);
    expect(rasterOf(next, layer.id).drawings).toHaveLength(2);
    expect(imageAt(next, layer.id, 5).src).toBe("data:a");
    expect(imageAt(next, layer.id, 10).src).toBe("");
    expect(imageAt(next, layer.id, 30).drawingId).toBe(drawingId);
    // Kopya ile başlayan çizim önceki resmi alır.
    const copy = addRasterDrawing(next, layer.id, 20, { copyCurrent: true });
    const withCopy = copy.command.apply(next);
    expect(imageAt(withCopy, layer.id, 20).src).toBe("");
    const fromPainted = addRasterDrawing(painted, layer.id, 4, { copyCurrent: true });
    expect(imageAt(fromPainted.command.apply(painted), layer.id, 4).src).toBe("data:a");
  });

  it("0. karede yeni çizim anahtar açmaz, görünen çizimi değiştirir", () => {
    const { doc, layer } = docWithRaster();
    const { command, drawingId } = addRasterDrawing(doc, layer.id, 0);
    const next = command.apply(doc);
    expect(next.animation.switches[layer.id]).toBeUndefined();
    expect(rasterOf(next, layer.id).current).toBe(drawingId);
  });

  it("çizimi olmayan katmana boyamak o karede çizim açar", () => {
    const { doc, layer } = docWithRaster();
    const empty = deleteRasterDrawing(doc, layer.id, layer.current as string).apply(doc);
    expect(rasterOf(empty, layer.id).drawings).toHaveLength(0);
    expect(rasterDrawingAt(empty, layer.id, 0)).toBeNull();
    const next = paintRaster(empty, layer.id, null, "data:b", { frame: 0 }).apply(empty);
    expect(imageAt(next, layer.id, 0).src).toBe("data:b");
  });

  it("çizimi silmek onu gösteren anahtarları da kaldırır", () => {
    const { doc, layer } = docWithRaster();
    const { command, drawingId } = addRasterDrawing(doc, layer.id, 10);
    const next = command.apply(doc);
    const removed = deleteRasterDrawing(next, layer.id, drawingId).apply(next);
    const keys = removed.animation.switches[layer.id]?.keys ?? [];
    expect(keys.some((k) => k.value === drawingId)).toBe(false);
    expect(imageAt(removed, layer.id, 12).drawingId).toBe(layer.current);
  });

  it("kopyalanan katman çizimlerini ve kare kare anahtarlarını taşır", () => {
    const { doc, layer } = docWithRaster();
    const next = addRasterDrawing(doc, layer.id, 10).command.apply(doc);
    const clip = copyLayer(next, layer.id);
    if (!clip) throw new Error("kopya yok");
    const pasted = pasteLayer(next, clip, null, 0);
    const out = pasted.command.apply(next);
    const copy = rasterOf(out, pasted.layerId);
    expect(copy.drawings).toEqual(rasterOf(next, layer.id).drawings);
    expect(out.animation.switches[pasted.layerId]).toEqual(next.animation.switches[layer.id]);
  });
});
