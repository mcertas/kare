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
  h.editor.setTool("draw-mesh");
  const warp = () => {
    const layer = findLayer(h.store.getState().doc, h.editor.getState().activeLayerId ?? "");
    if (layer?.type !== "warp" || !layer.mesh.net) throw new Error("ağ yok");
    return { layer, net: layer.mesh.net };
  };
  return { h, warp, image };
}

describe("Draw Mesh aracı (ADR 0089)", () => {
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

  it("sürüklemek ağı yerleştirir; Warp Mesh büker; Delete noktayı siler", () => {
    const { h, warp } = setup();
    h.click(0, 50);
    h.click(100, 50);
    h.drag([100, 50], [120, 60]);
    expect(warp().net.points[1]).toMatchObject({ x: 120, y: 60, restX: 120, restY: 60 });
    h.editor.setTool("warp-mesh");
    h.drag([120, 60], [100, 90]);
    expect(warp().net.points[1]).toMatchObject({ x: 100, y: 90, restX: 120, restY: 60 });
    // Bükülmüş ağa eklenen nokta tıklanan yerde durur ve bükümü bozmaz.
    h.editor.setTool("draw-mesh");
    h.key("Escape");
    h.click(50, 70);
    const added = warp().net.points[2];
    expect(added?.x).toBeCloseTo(50, 0);
    expect(added?.restX).toBeCloseTo(60, 0);
    h.key("Delete");
    expect(warp().net.points).toHaveLength(2);
  });

  it("yalnızca 0. karede çizilir", () => {
    const { h } = setup();
    const notices: string[] = [];
    h.editor.subscribeNotice((text) => notices.push(text));
    h.editor.setFrame(5);
    const steps = h.undoSteps();
    h.click(10, 10);
    expect(h.undoSteps()).toBe(steps);
    expect(notices).toHaveLength(1);
  });
});
