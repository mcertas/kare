import { describe, expect, it } from "vitest";
import type { EditorPointerEvent } from "../src";
import { createHarness } from "./helpers";

// Noktalar yalnızca seçili ya da üzerine gelinen şekillerde görünür (v2.22).

const at = (x: number, y: number): EditorPointerEvent => ({
  point: { x, y },
  pixelSize: 1,
  shiftKey: false,
  altKey: false,
  modKey: false,
});

function twoBoxes() {
  const h = createHarness();
  h.editor.setTool("rectangle");
  h.drag([0, 0], [100, 100]);
  h.drag([300, 0], [400, 100]);
  h.editor.setTool("select");
  h.click(600, 600);
  return h;
}

const shown = (h: ReturnType<typeof createHarness>) => h.editor.getOverlay().points.length;

describe("nokta görünürlüğü", () => {
  it("seçim yokken nokta görünmez; şekle tıklayınca yalnızca onunkiler görünür", () => {
    const h = twoBoxes();
    expect(shown(h)).toBe(0);
    h.click(50, 50);
    expect(shown(h)).toBe(4);
    h.click(600, 600);
    expect(shown(h)).toBe(0);
  });

  it("fareyle üzerine gelinen şeklin noktaları da görünür", () => {
    const h = twoBoxes();
    h.click(50, 50);
    h.editor.pointerMove(at(350, 50));
    expect(shown(h)).toBe(8);
    h.editor.pointerMove(at(600, 600));
    expect(shown(h)).toBe(4);
  });

  it("Show All Points bütün noktaları gösterir", () => {
    const h = twoBoxes();
    h.editor.setShowAllPoints(true);
    expect(shown(h)).toBe(8);
  });
});
