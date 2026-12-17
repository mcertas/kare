import { createImageLayer, findLayer } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

function setup() {
  const h = createHarness();
  const doc = h.store.getState().doc;
  const image = createImageLayer("Pic", "data:image/png;base64,AA==", 200, 100);
  h.store.execute({
    label: "resim",
    apply: (d) => ({ ...d, layers: [image] }),
    revert: () => doc,
  });
  h.editor.setActiveLayer(image.id);
  h.editor.setTool("warp-mesh");
  const warp = () => {
    const layer = findLayer(h.store.getState().doc, h.editor.getState().activeLayerId ?? "");
    if (layer?.type !== "warp" || !layer.mesh.net) throw new Error("ağ yok");
    return { layer, net: layer.mesh.net };
  };
  return { h, warp, image };
}

describe("Warp aracı, çizilen ağ (ADR 0089, 0091)", () => {
  it("ilk tıklama resmi warp katmanına alır; art arda tıklamalar bağlanır", () => {
    const { h, warp, image } = setup();
    const steps = h.undoSteps();
    h.click(0, 50);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(warp().layer.children[0]?.id).toBe(image.id);
    h.click(100, 50);
    h.click(200, 50);
    expect(warp().net.points).toHaveLength(3);
    expect(warp().net.edges).toHaveLength(2);
    // Esc zinciri bitirir; sonraki nokta bağsız başlar.
    h.key("Escape");
    h.click(100, 0);
    expect(warp().net.edges).toHaveLength(2);
    // Var olan noktaya tıklamak ona bağlar.
    h.click(100, 50);
    expect(warp().net.points).toHaveLength(4);
    expect(warp().net.edges).toHaveLength(3);
    // Çizginin üstüne tıklamak araya nokta koyar.
    h.key("Escape");
    h.click(50, 50);
    expect(warp().net.points).toHaveLength(5);
    expect(warp().net.edges).toHaveLength(4);
  });

  it("0. karede sürüklemek ağı yerleştirir, 1. kareden sonra büker ve anahtar yazar", () => {
    const { h, warp } = setup();
    h.click(0, 50);
    h.click(100, 50);
    h.drag([100, 50], [120, 60]);
    expect(warp().net.points[1]).toMatchObject({ x: 120, y: 60, restX: 120, restY: 60 });
    // Çizerken yumuşak seçim yok, noktayı ok tuşu da yerleştirir.
    h.key("ArrowRight");
    expect(warp().net.points[1]).toMatchObject({ x: 121, restX: 121 });

    h.editor.setFrame(12);
    const id = warp().net.points[1]?.id ?? "";
    h.drag([121, 60], [101, 90]);
    expect(warp().net.points[1]).toMatchObject({ x: 121, y: 60, restX: 121, restY: 60 });
    const keys = h.store.getState().doc.animation.points[id]?.keys;
    expect(keys?.at(-1)).toMatchObject({ frame: 12, value: { x: 101, y: 90 } });
    // İleri karede boşa tıklamak nokta eklemez, seçimi bırakır.
    h.click(300, 300);
    expect(warp().net.points).toHaveLength(2);
    expect(h.editor.getState().selection.size).toBe(0);

    h.editor.setFrame(0);
    h.click(50, 55);
    expect(warp().net.points).toHaveLength(3);
    h.key("Delete");
    expect(warp().net.points).toHaveLength(2);
  });

  it("içindeki resim etkinken de ağı düzenler; Shift ile seçilenler birlikte yerleşir", () => {
    const { h, warp, image } = setup();
    h.click(0, 50);
    h.click(100, 50);
    h.editor.setActiveLayer(image.id);
    h.click(200, 50);
    expect(warp().net.points).toHaveLength(3);
    h.click(0, 50, { shiftKey: true });
    expect(h.editor.getState().selection.size).toBe(2);
    h.drag([200, 50], [210, 60]);
    expect(warp().net.points.map((p) => p.restY)).toEqual([60, 50, 60]);

    h.editor.setFrame(5);
    h.editor.setActiveLayer(image.id);
    h.drag([100, 50], [100, 80]);
    const id = warp().net.points[1]?.id ?? "";
    expect(h.store.getState().doc.animation.points[id]?.keys.at(-1)?.value).toEqual({
      x: 100,
      y: 80,
    });
  });

  it("ağ yokken ileri karede bir şey yapmaz", () => {
    const { h } = setup();
    h.editor.setFrame(5);
    const steps = h.undoSteps();
    h.click(10, 10);
    expect(h.undoSteps()).toBe(steps);
  });
});
