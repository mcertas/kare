import {
  addAction,
  addLayer,
  createAction,
  createWarpLayer,
  createWarpMesh,
  findAction,
  findLayer,
  type WarpLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** (0,0)–(200,200) üzerinde 2×2 hücreli warp katmanı; orta nokta (100,100). */
function warped() {
  const h = createHarness();
  const doc = h.store.getState().doc;
  const mesh = createWarpMesh({ x: 0, y: 0, width: 200, height: 200 }, 2, 2);
  const warp: WarpLayer = { ...createWarpLayer("Warp", mesh), id: "warp" };
  h.store.execute(addLayer(doc, warp, null, doc.layers.length));
  h.editor.setActiveLayer("warp");
  h.editor.setTool("warp-mesh");
  const center = mesh.points[4]?.id ?? "";
  const meshOf = () => (findLayer(h.store.getState().doc, "warp") as WarpLayer).mesh;
  return { h, center, meshOf };
}

describe("Warp aracı, ızgara", () => {
  it("noktayı sürüklemek tek undo adımında taşır; 0. karede kayıtlı konumu değiştirir", () => {
    const { h, center, meshOf } = warped();
    const steps = h.undoSteps();
    h.drag([100, 100], [130, 90]);
    expect(meshOf().points[4]).toMatchObject({ id: center, x: 130, y: 90 });
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.editor.getState().selection).toEqual(new Set([center]));
  });

  it("başka karede anahtar yazar; ızgara çizgileri ve noktaları editör katmanında", () => {
    const { h, center } = warped();
    h.editor.setFrame(10);
    h.drag([100, 100], [120, 100]);
    expect(h.store.getState().doc.animation.points[center]?.keys.map((k) => k.frame)).toEqual([
      0, 10,
    ]);
    const overlay = h.editor.getOverlay();
    expect(overlay.points).toHaveLength(9);
    expect(overlay.meshLines).toHaveLength(12);
    expect(overlay.points[4]).toMatchObject({ x: 120, y: 100, state: "selected" });
  });

  it("kutu ile seçer, ok tuşları seçili noktaları kaydırır, Ctrl+A tümünü seçer", () => {
    const { h, meshOf } = warped();
    h.drag([-10, -10], [110, 110]);
    expect(h.editor.getState().selection.size).toBe(4);
    expect(h.key("ArrowRight", { shiftKey: true })).toBe(true);
    expect(meshOf().points[0]).toMatchObject({ x: 10, y: 0 });
    expect(meshOf().points[2]).toMatchObject({ x: 200, y: 0 });
    h.key("a", { modKey: true });
    expect(h.editor.getState().selection.size).toBe(9);
  });

  it("aksiyon düzenlerken ızgara noktası aksiyona yazılır", () => {
    const { h, center } = warped();
    const doc = h.store.getState().doc;
    h.store.execute(addAction(doc, { ...createAction("Dön", null, 10), id: "a" }));
    h.editor.setEditingAction("a");
    h.editor.setFrame(10);
    h.drag([100, 100], [140, 100]);
    const after = h.store.getState().doc;
    expect(findAction(after, "a")?.animation.points[center]?.keys.map((k) => k.frame)).toEqual([
      0, 10,
    ]);
    expect(after.animation.points[center]).toBeUndefined();
  });
});

describe("yumuşak seçim", () => {
  it("] ile açılınca komşular uzaklıkla azalan oranda gelir; [ kapatır", () => {
    const { h, meshOf } = warped();
    expect(h.key("]")).toBe(true);
    h.editor.setFrame(0);
    // Orta noktayı 40 birim sağa çek: 80 px yarıçapta, 100 birim uzaktaki komşular gelmez.
    h.drag([100, 100], [140, 100]);
    expect(meshOf().points[4]?.x).toBeCloseTo(140, 9);
    expect(meshOf().points[3]?.x).toBe(0);
    // Yarıçapı büyüt: komşu (0,100) artık az da olsa gelir.
    for (let i = 0; i < 4; i++) h.key("]");
    h.drag([140, 100], [180, 100]);
    const neighbour = meshOf().points[3]?.x ?? 0;
    expect(neighbour).toBeGreaterThan(0);
    expect(neighbour).toBeLessThan(40);
    const at = { pixelSize: 1, shiftKey: false, altKey: false, modKey: false };
    h.editor.pointerMove({ ...at, point: { x: 180, y: 100 } });
    expect(h.editor.getOverlay().brush).not.toBeNull();
    for (let i = 0; i < 20; i++) h.key("[");
    h.drag([180, 100], [200, 100]);
    expect(meshOf().points[3]?.x).toBeCloseTo(neighbour, 9);
  });
});
