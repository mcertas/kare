import {
  evaluateCamera,
  findLayer,
  getChannel,
  setCameraValues,
  setLayerParallax,
  setLayerValues,
} from "@kare/core";
import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

const camera = (h: Harness, frame = h.editor.getState().frame) =>
  evaluateCamera(h.store.getState().doc, frame);

/** Dünyadaki bir noktanın sayfada (ekranda) görünen yeri. */
const onPage = (h: Harness, p: { x: number; y: number }) =>
  transformPoint(h.editor.getScene().cameraMatrix, p);

describe("Camera aracı", () => {
  it("sürüklemek kamerayı kaydırır: sahne fareyi izler, tek undo adımı", () => {
    const h = createHarness();
    h.editor.setTool("camera");
    const steps = h.undoSteps();
    const world = { x: 500, y: 400 };
    const before = onPage(h, world);
    h.drag([500, 400], [560, 370]);
    const after = onPage(h, world);
    expect(after.x - before.x).toBeCloseTo(60);
    expect(after.y - before.y).toBeCloseTo(-30);
    expect(h.undoSteps()).toBe(steps + 1);
  });

  it("yakınken ve dönükken de sahne fareyi izler", () => {
    const h = createHarness();
    const doc = h.store.getState().doc;
    h.store.execute(setCameraValues(doc, { zoom: 2, rotation: 30, x: 50 }, 0));
    h.editor.setTool("camera");
    const world = { x: 900, y: 500 };
    const before = onPage(h, world);
    h.drag([300, 300], [340, 320]);
    const after = onPage(h, world);
    expect(after.x - before.x).toBeCloseTo(40);
    expect(after.y - before.y).toBeCloseTo(20);
  });

  it("Alt+yukarı sürükle yaklaştırır, Ctrl+sürükle döndürür", () => {
    const h = createHarness();
    h.editor.setTool("camera");
    h.drag([500, 500], [500, 300], { altKey: true });
    expect(camera(h).zoom).toBeCloseTo(2);
    const { width, height } = h.store.getState().doc.meta;
    // Sayfa ortasının sağından altına çeyrek tur: sahne saat yönünde döner, kamera tersine.
    h.drag([width / 2 + 100, height / 2], [width / 2, height / 2 + 100], { modKey: true });
    expect(camera(h).rotation).toBeCloseTo(-90);
  });

  it("0 dışındaki karede anahtar yazar, 0. karedeki değer kalır", () => {
    const h = createHarness();
    h.editor.setFrame(12);
    h.editor.setTool("camera");
    h.drag([500, 400], [520, 400]);
    const channel = getChannel(h.store.getState().doc.animation, { kind: "camera", property: "x" });
    expect(channel?.keys.map((k) => k.frame)).toEqual([0, 12]);
    expect(camera(h, 0).x).toBe(0);
  });

  it("kamera hareketliyken metin aracı tıklanan yere koyar", () => {
    const h = createHarness();
    h.store.execute(setCameraValues(h.store.getState().doc, { zoom: 2, x: 100 }, 0));
    h.editor.setTool("text");
    h.click(300, 200);
    const id = h.editor.getState().activeLayerId ?? "";
    const layer = h.editor.getScene().layers.find((l) => l.id === id);
    const text = findLayer(h.store.getState().doc, id);
    if (layer?.kind !== "vector" || text?.type !== "vector" || !text.text)
      throw new Error("no text");
    const shown = transformPoint(layer.matrix, { x: text.text.x, y: text.text.y });
    expect(shown.x).toBeCloseTo(300);
    expect(shown.y).toBeCloseTo(200);
  });
});

describe("derinlikli katmanda araçlar", () => {
  it("Transform Layer ve nokta sürükleme imleci izler (parallax 0.5, kamera kaymış)", () => {
    const h = createHarness();
    const doc = h.store.getState().doc;
    const id = h.editor.getState().activeLayerId ?? "";
    h.store.execute(setLayerParallax(doc, id, 0.5));
    h.store.execute(setCameraValues(h.store.getState().doc, { x: 200, zoom: 1.5 }, 0));
    h.editor.setTool("rectangle");
    h.drag([300, 300], [400, 400]);
    const world = () => {
      const layer = h.editor.getScene().layers.find((l) => l.id === id);
      const p = layer?.kind === "vector" ? layer.shapes[0]?.contours[0]?.points[0] : undefined;
      if (!layer || !p) throw new Error("no point");
      return transformPoint(layer.matrix, p);
    };
    // Dikdörtgen çizildiği yerde görünür.
    expect(world().x).toBeCloseTo(300);
    expect(world().y).toBeCloseTo(300);
    h.editor.setTool("transform-layer");
    h.drag([320, 320], [350, 310]);
    expect(world().x).toBeCloseTo(330);
    expect(world().y).toBeCloseTo(290);
  });
});

describe("hareket yolu overlay'i", () => {
  it("açıkken etkin katmanın yolu, anahtarları ve geçerli kare", () => {
    const h = createHarness();
    const id = h.editor.getState().activeLayerId ?? "";
    h.store.execute(setLayerValues(h.store.getState().doc, id, { x: 100 }, 10, "Move", "linear"));
    expect(h.editor.getOverlay().motionPath ?? null).toBeNull();
    h.editor.setShowMotionPath(true);
    h.editor.setFrame(5);
    const path = h.editor.getOverlay().motionPath;
    const duration = h.store.getState().doc.meta.duration;
    expect(path?.points).toHaveLength(Math.min(duration, 120));
    // Yol 1. kareden başlar (kurulum karesi yok, v2.27); anahtarlar ve geçerli kare yol sırası.
    expect(path?.keys).toEqual([9]);
    expect(path?.current).toBe(4);
    expect(h.editor.motionPathTarget()).toEqual({ kind: "layer", layerId: id });
  });
});
