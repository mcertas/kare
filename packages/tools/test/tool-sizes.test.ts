import { describe, expect, it } from "vitest";
import { TOOL_SIZES, type ToolSizeId } from "../src";
import { createHarness } from "./helpers";

const ids = Object.keys(TOOL_SIZES) as ToolSizeId[];

describe("araç boyları editör durumunda", () => {
  it("[ ve ] her aracın kendi boyunu değiştirir ve sınırlarda durur", () => {
    for (const id of ids) {
      const h = createHarness();
      const size = () => h.editor.getState().toolSizes[id];
      // Warp 0. karede ağ çizer; yumuşak seçim bükerken, sonraki karelerdedir.
      h.editor.setFrame(1);
      h.editor.setTool(id);
      const before = size();
      h.key("]");
      expect(size(), id).toBeGreaterThan(before);
      for (let i = 0; i < 40; i++) h.key("]");
      expect(size(), id).toBe(TOOL_SIZES[id].max);
      for (let i = 0; i < 60; i++) h.key("[");
      expect(size(), id).toBe(TOOL_SIZES[id].soft ? 0 : TOOL_SIZES[id].min);
      const others = ids.filter((o) => o !== id);
      for (const o of others) {
        expect(h.editor.getState().toolSizes[o]).toBe(TOOL_SIZES[o].soft ? 0 : TOOL_SIZES[o].start);
      }
    }
  });

  it("çubuktan verilen boy fırça dairesinde görünür", () => {
    const h = createHarness();
    h.editor.setTool("liquify");
    h.editor.setToolSize("liquify", 240);
    h.editor.pointerMove({
      point: { x: 10, y: 10 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.editor.getOverlay().brush?.radius).toBe(120);
    h.editor.setToolSize("liquify", 1);
    expect(h.editor.getState().toolSizes.liquify).toBe(20);
    h.editor.setToolSize("liquify", Number.NaN);
    expect(h.editor.getState().toolSizes.liquify).toBe(20);
  });

  it("Gradient tıkladığı şekli seçer (Fill kutusu onu düzenlesin)", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    h.editor.setTool("gradient");
    h.key("Escape");
    h.editor.clearSelection();
    h.drag([20, 50], [80, 50]);
    expect(h.editor.getState().selection.size).toBe(4);
  });
});
