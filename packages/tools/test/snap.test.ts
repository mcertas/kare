import { findLayer } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

function snapping() {
  const h = createHarness();
  h.editor.setGrid({ size: 20, show: true, snap: true });
  return h;
}

describe("ızgaraya yapıştırma", () => {
  it("Add Point noktayı ızgaraya koyar; Alt ile serbest", () => {
    const h = snapping();
    h.editor.setTool("add-point");
    h.click(13, 27);
    h.click(52, 9, { altKey: true });
    expect(h.points().map((p) => [p.x, p.y])).toEqual([
      [20, 20],
      [52, 9],
    ]);
  });

  it("sürüklenen nokta ızgaraya oturur, ok tuşu ızgarayı yok sayar", () => {
    const h = snapping();
    h.editor.setTool("add-point");
    h.click(40, 40);
    h.key("Escape");
    h.editor.setTool("select");
    h.drag([40, 40], [67, 98]);
    expect(h.points()[0]).toMatchObject({ x: 60, y: 100 });
    h.key("ArrowRight");
    expect(h.points()[0]).toMatchObject({ x: 61, y: 100 });
  });

  it("dikdörtgenin köşeleri ızgaraya oturur", () => {
    const h = snapping();
    h.editor.setTool("rectangle");
    h.drag([3, 4], [97, 58]);
    const xs = h.points().map((p) => p.x);
    const ys = h.points().map((p) => p.y);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([
      0, 100, 0, 60,
    ]);
  });

  it("Transform Layer katmanı ızgara adımlarıyla taşır; snap kapalıyken serbest", () => {
    const h = snapping();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    h.editor.setTool("transform-layer");
    h.drag([30, 30], [57, 44]);
    const id = h.editor.getState().activeLayerId ?? "";
    const layer = () => findLayer(h.store.getState().doc, id);
    expect(layer()?.transform).toMatchObject({ x: 20, y: 20 });
    h.editor.setGrid({ size: 20, show: true, snap: false });
    h.drag([30, 30], [33, 31]);
    expect(layer()?.transform).toMatchObject({ x: 23, y: 21 });
  });

  it("ızgara açıkken editör katmanı aralığını taşır", () => {
    const h = snapping();
    expect(h.editor.getOverlay().grid).toBe(20);
    h.editor.setGrid({ size: 20, show: false, snap: true });
    expect(h.editor.getOverlay().grid).toBeNull();
  });
});
