import { defaultPerspective, setPerspective, type PerspectiveGuide } from "@kare/core";
import { transformPoint, type Vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { dragPerspective, perspectivePartAt } from "../src";
import { createHarness } from "./helpers";

/** Tek kaçış noktalı kılavuz: nokta (600, 100). */
function withGuide(snap = true) {
  const h = createHarness();
  const doc = h.store.getState().doc;
  const guide: PerspectiveGuide = {
    ...defaultPerspective(1, doc.meta),
    vanishing: [
      { x: 600, y: 100 },
      { x: 900, y: 100 },
      { x: 300, y: 900 },
    ],
  };
  h.store.execute(setPerspective(doc, guide));
  h.editor.setPerspectiveSettings({ show: true, snap });
  return h;
}

/** Etkin katmanın ilk şeklinin noktaları, dünya koordinatında. */
function worldPoints(h: ReturnType<typeof createHarness>): Vec2[] {
  const layer = h.editor.getScene().layers.find((l) => l.id === h.editor.getState().activeLayerId);
  const m = layer && "matrix" in layer ? layer.matrix : undefined;
  return h.points().map((p) => (m ? transformPoint(m, p) : p));
}

const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

describe("perspektif aracı (v2.26)", () => {
  it("kılavuz yokken tıklanan yerde tek noktalı kılavuz oluşur; sürükleme tek undo adımı", () => {
    const h = createHarness();
    h.editor.setTool("perspective");
    h.drag([200, 150], [260, 170]);
    const guide = h.store.getState().doc.perspective;
    expect(guide?.kind).toBe(1);
    expect(guide?.vanishing[0]).toEqual({ x: 260, y: 170 });
    expect(h.undoSteps()).toBe(1);
    h.store.undo();
    expect(h.store.getState().doc.perspective).toBeUndefined();
  });

  it("kaçış noktası ve ufuk sürüklenir; Shift yalnızca yatay", () => {
    const h = withGuide();
    h.editor.setTool("perspective");
    h.drag([600, 100], [650, 130], { shiftKey: true });
    expect(h.store.getState().doc.perspective?.vanishing[0]).toEqual({ x: 650, y: 100 });
    // Ufuk (y = 100) aşağı kayar.
    h.drag([200, 101], [200, 141]);
    expect(h.store.getState().doc.perspective?.vanishing[0]).toEqual({ x: 650, y: 140 });
    expect(h.undoSteps()).toBe(3);
  });

  it("tutulan parça: en yakın nokta, sonra ufuk", () => {
    const guide = defaultPerspective(2, { width: 800, height: 600 });
    const [a, b] = guide.vanishing;
    expect(perspectivePartAt(guide, { x: a.x + 3, y: a.y }, 1)).toBe(0);
    expect(perspectivePartAt(guide, { x: b.x, y: b.y - 4 }, 1)).toBe(1);
    expect(perspectivePartAt(guide, { x: 400, y: a.y + 5 }, 1)).toBe(-1);
    expect(perspectivePartAt(guide, { x: 400, y: a.y + 50 }, 1)).toBeNull();
    const moved = dragPerspective(guide, -1, { x: 30, y: 20 });
    expect(moved.vanishing[0]).toEqual({ x: a.x, y: a.y + 20 });
    expect(moved.vanishing[1]).toEqual({ x: b.x, y: b.y + 20 });
    expect(moved.vanishing[2]).toEqual(guide.vanishing[2]);
  });

  it("Kalem çizgisi kaçış noktasına giden doğruya yapışır", () => {
    const h = withGuide();
    h.editor.setTool("pencil");
    // (100, 400)'den kaçış noktasına doğru, biraz sapan bir el hareketi.
    h.drag([100, 400], [330, 245]);
    const pts = worldPoints(h);
    expect(pts.length).toBeGreaterThanOrEqual(2);
    const vp = { x: 600, y: 100 };
    for (const p of pts)
      expect(Math.abs(cross({ x: 100, y: 400 }, vp, p))).toBeLessThan(1e-6 * 500 * 500 + 1e-3);
  });

  it("yatay çizgi yataya oturur; Alt ile ve yapışma kapalıyken serbest", () => {
    const h = withGuide();
    h.editor.setTool("pencil");
    h.drag([100, 400], [300, 412]);
    for (const p of worldPoints(h)) expect(p.y).toBeCloseTo(400);

    const free = withGuide();
    free.editor.setTool("pencil");
    free.drag([100, 400], [300, 412], { altKey: true });
    expect(worldPoints(free).at(-1)?.y).toBeCloseTo(412);

    const off = withGuide(false);
    off.editor.setTool("pencil");
    off.drag([100, 400], [300, 412]);
    expect(worldPoints(off).at(-1)?.y).toBeCloseTo(412);
  });

  it("yön seçilene kadar hareketler araca gitmez: çizginin başı da doğrunun üstünde", () => {
    const h = withGuide();
    h.editor.setTool("pencil");
    // 10 adımda 5 piksellik ilk adım (< 8 px) eğik; araç onu hiç görmez.
    h.drag([100, 400], [150, 404]);
    for (const p of worldPoints(h)) expect(p.y).toBeCloseTo(400);
  });

  it("kaplama: kılavuz görünürken çizilir; gizliyken yalnızca Perspective aracında", () => {
    const h = withGuide(false);
    const shown = h.editor.getOverlay().perspective;
    expect(shown?.vanishing).toEqual([{ x: 600, y: 100 }]);
    expect(shown?.editable).toBe(false);
    h.editor.setPerspectiveSettings({ show: false, snap: false });
    expect(h.editor.getOverlay().perspective).toBeUndefined();
    h.editor.setTool("perspective");
    expect(h.editor.getOverlay().perspective?.editable).toBe(true);
  });

  it("çizerken yapışılan doğru kaplamada görünür", () => {
    const h = withGuide();
    h.editor.setTool("pencil");
    h.editor.pointerDown({
      point: { x: 100, y: 400 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.editor.pointerMove({
      point: { x: 140, y: 401 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    const lock = h.editor.getOverlay().perspective?.lock;
    expect(lock?.a.y).toBeCloseTo(400);
    expect(lock?.b.y).toBeCloseTo(400);
    h.editor.pointerUp({
      point: { x: 140, y: 401 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.editor.getOverlay().perspective?.lock).toBeNull();
  });
});
