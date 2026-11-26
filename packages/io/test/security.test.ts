import { addLayer, createDocument, createImageLayer, type KareDocument } from "@kare/core";
import { describe, expect, it } from "vitest";
import { isEmbeddedSource, readJson, serializeJson } from "../src";

// Güvenlik (v2.21.1): dosyadaki resim, ses, fırça ve doku kaynakları gömülü olmalı; dış
// bağlantılar (https://…) dosya açılırken reddedilir.

const PNG = "data:image/png;base64,iVBORw0KGgo=";

function withImage(src: string): string {
  let doc: KareDocument = createDocument();
  doc = addLayer(doc, createImageLayer("Pic", src, 1, 1), null, 1).apply(doc);
  return serializeJson(doc);
}

describe("gömülü kaynaklar", () => {
  it("data: adresi ve boş kaynak gömülüdür; bağlantılar değildir", () => {
    expect(isEmbeddedSource(PNG)).toBe(true);
    expect(isEmbeddedSource("DATA:image/png;base64,AA==")).toBe(true);
    expect(isEmbeddedSource("")).toBe(true);
    for (const link of [
      "https://example.com/a.png",
      "http://127.0.0.1/x",
      "//example.com/a.png",
      "file:///C:/secret.png",
      "blob:https://example.com/1",
      "a.png",
      " data:,",
    ]) {
      expect(isEmbeddedSource(link), link).toBe(false);
    }
  });

  it("dış bağlantılı resmi olan dosya açılmaz ve hatada nedeni söylenir", () => {
    expect(readJson(withImage(PNG)).ok).toBe(true);
    const result = readJson(withImage("https://example.com/track.png"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/links to other files or websites/);
  });

  it("ses izi ve raster çizimi de denetlenir", () => {
    const base = JSON.parse(withImage(PNG)) as Record<string, unknown>;
    const open = (patch: Record<string, unknown>) =>
      readJson(JSON.stringify({ ...base, ...patch })).ok;
    expect(
      open({
        audio: [
          {
            id: "a1",
            name: "x",
            src: "https://e.com/a.mp3",
            startFrame: 0,
            volume: 1,
            muted: false,
          },
        ],
      }),
    ).toBe(false);
    const layers = base["layers"] as unknown[];
    const raster = {
      id: "lyr_r",
      name: "R",
      visible: true,
      locked: false,
      opacity: 1,
      transform: (layers[0] as { transform: unknown }).transform,
      type: "raster",
      width: 10,
      height: 10,
      drawings: [{ id: "drw_a", src: "https://e.com/r.png" }],
      current: "drw_a",
    };
    expect(open({ layers: [...layers, raster] })).toBe(false);
    expect(
      open({ layers: [...layers, { ...raster, drawings: [{ id: "drw_a", src: PNG }] }] }),
    ).toBe(true);
  });
});
