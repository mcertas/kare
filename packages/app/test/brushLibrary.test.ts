import {
  addBrush,
  createDocument,
  createDocumentBrush,
  createDocumentStore,
  DEFAULT_BRUSH_SETTINGS,
  DEFAULT_GRAIN,
  type BrushSettings,
} from "@kare/core";
import { readJson, serializeJson } from "@kare/io";
import { describe, expect, it } from "vitest";
import { addLibraryBrush, parseLibrary, type LibraryBrush } from "../src/brushLibrary";

// Fırça kütüphanesi (v2.26): kare ile gelen telifsiz fırçalar.

declare const process: {
  getBuiltinModule(id: "node:fs"): {
    readFileSync(path: URL, encoding?: "utf8"): string | Uint8Array;
    existsSync(path: URL): boolean;
  };
};
const fs = process.getBuiltinModule("node:fs");
const library = new URL("../public/brush-library/", import.meta.url);

/** Ayarlar kayıtlı bir dosyada geçerli mi (io'nun şemasıyla)? */
function brushSchemaCheck(settings: BrushSettings): boolean {
  const base = createDocument();
  const brush = {
    ...createDocumentBrush("t", "data:image/png;base64,AA==", 1, 1),
    defaults: settings,
  };
  return readJson(serializeJson(addBrush(base, brush).apply(base))).ok;
}

describe("kütüphane dosyası", () => {
  it("bozuk girdiler atlanır", () => {
    const good = {
      id: "a",
      name: "A",
      source: "kenney-particle",
      tip: "a.png",
      width: 2,
      height: 2,
      settings: DEFAULT_BRUSH_SETTINGS,
    };
    expect(parseLibrary([good, { ...good, width: "2" }, null, 5])).toEqual([good]);
    expect(parseLibrary({ not: "a list" })).toEqual([]);
  });

  it("kare ile gelen kütüphane: 10 fırça, resimleri var, ayarları dosya şemasına uyar", () => {
    const entries = parseLibrary(
      JSON.parse(String(fs.readFileSync(new URL("library.json", library), "utf8"))),
    );
    expect(entries).toHaveLength(10);
    expect(new Set(entries.map((e) => e.id)).size).toBe(10);
    for (const entry of entries) {
      expect(fs.existsSync(new URL(entry.tip, library)), entry.tip).toBe(true);
      if (entry.grain) expect(fs.existsSync(new URL(entry.grain.file, library))).toBe(true);
      // Kaynaklar LICENSES.md'de yazılı setlerden.
      expect(["cats-basics", "kenney-particle", "kenney-splat"]).toContain(entry.source);
      expect(brushSchemaCheck(entry.settings), entry.name).toBe(true);
      expect(Math.max(entry.width, entry.height)).toBeLessThanOrEqual(256);
    }
  });
});

describe("projeye ekleme", () => {
  const entry: LibraryBrush = {
    id: "x",
    name: "Sketch",
    source: "cats-basics",
    tip: "x.png",
    width: 4,
    height: 4,
    settings: { ...DEFAULT_BRUSH_SETTINGS, grain: { ...DEFAULT_GRAIN, textureId: "placeholder" } },
    grain: { file: "x-grain.png", width: 8, height: 8, name: "Sketch grain" },
  };
  const load = (file: string) => Promise.resolve(`data:image/png;base64,${file}`);

  it("uç ve doku tek adımda eklenir; aynı fırça ikinci kez eklenmez", async () => {
    const store = createDocumentStore(createDocument());
    const before = store.getState().past.length;
    const first = await addLibraryBrush(store, entry, load);
    const doc = store.getState().doc;
    expect(doc.brushes).toHaveLength(1);
    expect(doc.brushes[0]?.src).toBe("data:image/png;base64,x.png");
    expect(doc.textures).toHaveLength(1);
    expect(first.settings.grain?.textureId).toBe(doc.textures?.[0]?.id);
    expect(store.getState().past.length).toBe(before + 1);

    const again = await addLibraryBrush(store, entry, load);
    expect(again.id).toBe(first.id);
    expect(store.getState().doc.brushes).toHaveLength(1);
  });
});
