import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

describe("renk ve kalınlık anahtarları", () => {
  it("Paint Bucket 0. kare dışında renk anahtarı yazar; Alt+tıklama o karedeki rengi alır", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    h.editor.setFrame(10);
    h.editor.perform({ type: "style", patch: { fill: "#00ff00" } });
    h.editor.setTool("paint-bucket");
    h.editor.setSelection([]);
    h.editor.perform({ type: "style", patch: { fill: "#0000ff" } });
    h.click(50, 50);
    const shape = h.shapes()[0];
    const keys = shape && h.store.getState().doc.animation.shapes?.[shape.id]?.fill?.keys;
    expect(keys?.map((k) => k.frame)).toEqual([0, 10]);
    expect(keys?.[1]?.value).toBe("#0000ff");
    h.editor.setFrame(0);
    h.click(50, 50, { altKey: true });
    expect(h.editor.getState().style.fill).toBe(shape?.style.fill);
  });
});
