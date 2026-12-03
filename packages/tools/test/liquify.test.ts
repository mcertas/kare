import { describe, expect, it } from "vitest";
import { liquifyStep, type EditorPointerEvent } from "../src";
import { createHarness } from "./helpers";

// Liquify (v2.23): fırçayla noktaları itme, döndürme, toplama.

const at = (x: number, y: number, altKey = false): EditorPointerEvent => ({
  point: { x, y },
  pixelSize: 1,
  shiftKey: false,
  altKey,
  modKey: false,
});

describe("liquifyStep", () => {
  it("Push fırçanın altındaki noktayı hareketle iter, dışındakine dokunmaz", () => {
    const moved = liquifyStep("push", { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }, 50, false);
    expect(moved.x).toBeCloseTo(8);
    const far = { x: 100, y: 0 };
    expect(liquifyStep("push", far, { x: 0, y: 0 }, { x: 10, y: 0 }, 50, false)).toBe(far);
  });

  it("Twirl döndürür (Alt ters yöne); Pinch toplar (Alt dışarı)", () => {
    const c = { x: 0, y: 0 };
    const p = { x: 20, y: 0 };
    expect(liquifyStep("twirl", p, c, c, 50, false).y).toBeGreaterThan(0);
    expect(liquifyStep("twirl", p, c, c, 50, true).y).toBeLessThan(0);
    expect(liquifyStep("pinch", p, c, c, 50, false).x).toBeLessThan(20);
    expect(liquifyStep("pinch", p, c, c, 50, true).x).toBeGreaterThan(20);
  });
});

describe("Liquify aracı", () => {
  function box() {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    h.editor.setTool("liquify");
    return h;
  }

  it("bir vuruş yakındaki noktaları iter; tek geri alma adımı", () => {
    const h = box();
    const before = h.undoSteps();
    const corner = () => h.points().find((p) => p.x < 50 && p.y < 50);
    h.drag([0, 0], [0, 30]);
    expect(corner()?.y).toBeGreaterThan(10);
    // Uzaktaki köşe kıpırdamaz.
    expect(h.points().some((p) => p.x === 100 && p.y === 100)).toBe(true);
    expect(h.undoSteps()).toBe(before + 1);
  });

  it("Pinch yerinde basınca da etki eder; Alt dışarı iter", () => {
    const h = box();
    h.editor.setLiquifyMode("pinch");
    const nearest = () => Math.min(...h.points().map((p) => Math.hypot(p.x - 100, p.y - 100)));
    h.editor.pointerDown(at(90, 90));
    h.editor.pointerUp(at(90, 90));
    expect(nearest()).toBeGreaterThan(0);
    const h2 = box();
    h2.editor.setLiquifyMode("pinch");
    h2.editor.pointerDown(at(90, 90, true));
    h2.editor.pointerUp(at(90, 90, true));
    const corner = h2.points().find((p) => p.x > 50 && p.y > 50);
    expect(corner && corner.x).toBeGreaterThan(100);
  });

  it("seyrek kenara nokta ekler: noktasız kenarın ortası da itilir (v2.24)", () => {
    const h = box();
    const before = h.undoSteps();
    const count = h.points().length;
    // Üst kenarın ortası (50, 0); en yakın köşe 50 birim uzakta, fırça yarıçapı 50.
    h.drag([50, 0], [50, -25]);
    expect(h.points().length).toBeGreaterThan(count);
    // Üst kenarda ortası yukarı itilmiş bir nokta var; köşeler yerinde.
    expect(h.points().some((p) => p.x > 30 && p.x < 70 && p.y < -5)).toBe(true);
    expect(h.points().some((p) => p.x === 0 && p.y === 0)).toBe(true);
    expect(h.undoSteps()).toBe(before + 1);
  });
});
