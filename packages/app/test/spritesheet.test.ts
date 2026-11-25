import { createDocument, createMarker, type KareDocument } from "@kare/core";
import { describe, expect, it } from "vitest";
import { sheetJson, sheetLayout } from "../src/export/spritesheet";

// Sprite sheet (v2.14).

describe("sprite sheet yerleşimi", () => {
  it("kareleri olabildiğince kare bir sayfaya dizer, aralarında boşluk bırakır", () => {
    const layout = sheetLayout(10, 100, 50, 2);
    expect(layout).not.toBeNull();
    if (!layout) return;
    expect(layout.cells).toHaveLength(10);
    expect(layout.cells[1]).toEqual({ x: 102, y: 0 });
    // Her kare sayfanın içinde.
    for (const c of layout.cells) {
      expect(c.x + 100).toBeLessThanOrEqual(layout.width);
      expect(c.y + 50).toBeLessThanOrEqual(layout.height);
    }
    // Uzun bir şerit değil.
    expect(layout.columns).toBeGreaterThan(1);
    expect(layout.rows).toBeGreaterThan(1);
  });

  it("sığmayan sayfa için null", () => {
    expect(sheetLayout(400, 1920, 1080, 2, 8192)).toBeNull();
    expect(sheetLayout(0, 10, 10)).toBeNull();
    expect(sheetLayout(1, 8192, 8192, 2, 8192)?.cells).toEqual([{ x: 0, y: 0 }]);
  });
});

describe("sprite sheet JSON'u", () => {
  function doc(): KareDocument {
    const base = createDocument({ name: "Hero", fps: 25, duration: 20 });
    return {
      ...base,
      markers: [
        { ...createMarker(0, "idle"), game: { kind: "clip", loop: true } },
        { ...createMarker(10, "jump"), game: { kind: "clip", loop: false, next: "idle" } },
        { ...createMarker(12, "step", "left"), game: { kind: "event" } },
        createMarker(5, "plain"),
      ],
    };
  }

  it("Aseprite biçiminde kareler, etiketler ve kare'ye özgü klip/olaylar", () => {
    const frames = Array.from({ length: 20 }, (_, i) => i);
    const layout = sheetLayout(20, 64, 32);
    if (!layout) throw new Error("layout");
    const json = sheetJson(doc(), layout, frames, { w: 64, h: 32 }, "Hero.png", "2.14.0", 0.5);
    expect(json.frames).toHaveLength(20);
    expect(json.frames[3]).toMatchObject({
      filename: "Hero 3",
      frame: { ...layout.cells[3], w: 64, h: 32 },
      duration: 40,
    });
    expect(json.meta).toMatchObject({
      app: "kare",
      image: "Hero.png",
      size: { w: layout.width, h: layout.height },
      scale: "0.5",
    });
    expect(json.meta.frameTags).toEqual([
      { name: "idle", from: 0, to: 9, direction: "forward" },
      { name: "jump", from: 10, to: 19, direction: "forward", repeat: "1" },
    ]);
    expect(json.meta.kare.clips[1]).toEqual({
      name: "jump",
      from: 10,
      to: 19,
      loop: false,
      next: "idle",
    });
    expect(json.meta.kare.events).toEqual([{ frame: 12, name: "step", data: "left" }]);
  });

  it("kare aralığında sıra numaraları sayfadakilerdir; dışarıda kalanlar atılır", () => {
    const frames = [8, 9, 10, 11, 12];
    const layout = sheetLayout(5, 10, 10);
    if (!layout) throw new Error("layout");
    const json = sheetJson(doc(), layout, frames, { w: 10, h: 10 }, "a.png", "x", 1);
    expect(json.meta.frameTags.map((t) => [t.name, t.from, t.to])).toEqual([
      ["idle", 0, 1],
      ["jump", 2, 4],
    ]);
    expect(json.meta.kare.events).toEqual([{ frame: 4, name: "step", data: "left" }]);
  });
});
