import { describe, expect, it } from "vitest";
import {
  applyPressureCurve,
  DEFAULT_PEN,
  penWidth,
  TILT_WIDEN,
  type EditorPointerEvent,
} from "../src";
import { createHarness } from "./helpers";

// Kalem (v2.9): basınç eğrisi, yatıklık ve tahmin edilen noktalar.

const at = (x: number, extra: Partial<EditorPointerEvent> = {}): EditorPointerEvent => ({
  point: { x, y: 50 * Math.sin(x / 40) },
  pixelSize: 1,
  shiftKey: false,
  altKey: false,
  modKey: false,
  pointerType: "pen",
  ...extra,
});

/** Pencil ile 0'dan 300'e, her noktada aynı kalem değerleriyle çizer; noktaların kalınlıkları. */
function drawWith(h: ReturnType<typeof createHarness>, extra: Partial<EditorPointerEvent>) {
  const before = h.store.getState().doc.layers[0];
  const count = before?.type === "vector" ? before.shapes.length : 0;
  h.editor.setTool("pencil");
  h.editor.pointerDown(at(0, extra));
  for (let x = 5; x <= 300; x += 5) h.editor.pointerMove(at(x, extra));
  h.editor.pointerUp(at(300, extra));
  return h.points(count).map((p) => p.width);
}

describe("kalem: basınç eğrisi ve yatıklık (v2.9)", () => {
  it("eğri: Soft hafif dokunuşu kalınlaştırır, Firm inceltir; uçlar aynı", () => {
    expect(applyPressureCurve(0.3, "medium")).toBeCloseTo(0.3);
    expect(applyPressureCurve(0.3, "soft")).toBeGreaterThan(0.45);
    expect(applyPressureCurve(0.3, "firm")).toBeLessThan(0.15);
    for (const c of ["soft", "medium", "firm"] as const) {
      expect(applyPressureCurve(0, c)).toBe(0);
      expect(applyPressureCurve(1, c)).toBe(1);
      expect(applyPressureCurve(1.4, c)).toBe(1);
    }
  });

  it("editör basıncı seçilen eğriden geçirir", () => {
    const h = createHarness();
    const medium = drawWith(h, { pressure: 0.3 });
    h.editor.setPen({ ...DEFAULT_PEN, pressure: "soft" });
    const soft = drawWith(h, { pressure: 0.3 });
    h.editor.setPen({ ...DEFAULT_PEN, pressure: "firm" });
    const firm = drawWith(h, { pressure: 0.3 });
    expect(medium[0]).toBeCloseTo(penWidth(0.3, undefined) ?? 0, 6);
    expect(soft[0] ?? 0).toBeGreaterThan(medium[0] ?? 0);
    expect(firm[0] ?? 0).toBeLessThan(medium[0] ?? 0);
  });

  it("yatık kalem çizgiyi kalınlaştırır; ayar kapalıysa yatıklık yok sayılır", () => {
    const h = createHarness();
    const upright = drawWith(h, { pressure: 0.5, tilt: 0 });
    const flat = drawWith(h, { pressure: 0.5, tilt: 1 });
    expect(upright[0]).toBeCloseTo(1, 6);
    expect(flat[0]).toBeCloseTo(1 + TILT_WIDEN, 6);
    h.editor.setPen({ ...DEFAULT_PEN, tilt: false });
    expect(h.editor.getState().pen.tilt).toBe(false);
    const ignored = drawWith(h, { pressure: 0.5, tilt: 1 });
    expect(ignored[0]).toBeCloseTo(1, 6);
  });

  it("fareyle çizilen çizgide kalınlık yazılmaz", () => {
    const h = createHarness();
    const widths = drawWith(h, { pointerType: "mouse" });
    expect(widths.every((w) => w === undefined)).toBe(true);
  });

  it("tahmin edilen noktalar önizlemede görünür, kayda girmez", () => {
    const h = createHarness();
    h.editor.setTool("pencil");
    h.editor.pointerDown(at(0));
    h.editor.pointerMove(
      at(50, {
        predicted: [
          { x: 60, y: 0 },
          { x: 70, y: 0 },
        ],
      }),
    );
    const preview = h.editor.getOverlay().previewPolyline ?? [];
    expect(preview.at(-1)).toEqual({ x: 70, y: 0 });
    // Sonraki olayda tahmin yoksa önizleme gerçek noktada biter.
    h.editor.pointerMove(at(100));
    expect(h.editor.getOverlay().previewPolyline?.at(-1)?.x).toBeCloseTo(100);
    h.editor.pointerUp(at(100));
    expect(h.points(0).every((p) => p.x <= 100 + 1e-9)).toBe(true);
  });

  it("geçersiz ayar yok sayılır", () => {
    const h = createHarness();
    h.editor.setPen({ pressure: "nope" as "soft", tilt: true });
    expect(h.editor.getState().pen).toEqual(DEFAULT_PEN);
  });
});
