import { findLayer, setPointPositions, setShapeStyle } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

function draw(h: Harness, tool = "rectangle") {
  h.editor.setTool(tool);
  h.drag([0, 0], [100, 60]);
  h.editor.setTool("select");
  h.key("Escape");
  h.editor.setTool("scale");
}
const box = (h: Harness) => {
  const xs = h.points().map((p) => p.x);
  const ys = h.points().map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(
    (n) => Math.round(n * 1000) / 1000 || 0,
  );
};
const layerOf = (h: Harness) =>
  findLayer(h.store.getState().doc, h.editor.getState().activeLayerId as string);

describe("Scale aracı (ADR 0087)", () => {
  it("tıklanan şekil seçilir; köşe oranı korur, merkez yerinde kalır, tek undo adımı", () => {
    const h = createHarness();
    draw(h);
    h.click(30, 30);
    expect(h.editor.getState().selection.size).toBe(4);
    expect(h.editor.getOverlay().layerBox).toMatchObject({ pivot: { x: 50, y: 30 } });
    expect(h.editor.getOverlay().layerBox?.sides).toHaveLength(4);
    const steps = h.undoSteps();
    h.drag([100, 60], [150, 90]);
    expect(box(h)).toEqual([-50, -30, 150, 90]);
    expect(h.undoSteps()).toBe(steps + 1);
  });

  it("kenar yalnızca eni ya da boyu değiştirir; Alt karşı kenarı sabit tutar", () => {
    const h = createHarness();
    draw(h);
    h.click(30, 30);
    h.drag([100, 30], [125, 70]);
    expect(box(h)).toEqual([-25, 0, 125, 60]);
    h.drag([50, 0], [50, -60], { altKey: true });
    expect(box(h)).toEqual([-25, -60, 125, 60]);
  });

  it("ters yöne sürükleyince şekil çökmez ve ters dönmez", () => {
    const h = createHarness();
    draw(h);
    h.click(30, 30);
    h.drag([100, 60], [-400, -400]);
    const [x1 = 0, , x2 = 0] = box(h);
    expect(x2 - x1).toBeCloseTo(1, 3);
  });

  it("elle kıvrılmış kollar da ölçeklenir (elips elips kalır)", () => {
    const h = createHarness();
    draw(h, "ellipse");
    const handle = h.points()[0]?.handleOut.x ?? 0;
    expect(handle).toBeGreaterThan(0);
    h.click(50, 30);
    h.drag([100, 30], [150, 30]);
    expect(h.points()[0]?.handleOut.x).toBeCloseTo(handle * 2);
    expect(h.points()[1]?.handleOut.y).toBeCloseTo(h.points()[1]?.handleOut.y ?? 0);
  });

  it("Rotate da kolları döndürür", () => {
    const h = createHarness();
    draw(h, "ellipse");
    const before = h.points()[0]?.handleOut ?? { x: 0, y: 0 };
    h.editor.setTool("rotate");
    h.drag([80, 30], [50, 62], { shiftKey: true });
    expect(h.points()[0]?.handleOut.x).toBeCloseTo(0);
    expect(h.points()[0]?.handleOut.y).toBeCloseTo(before.x);
  });

  it("anahtara yazılan konumda kollar kalır ve kullanıcı bir kez uyarılır", () => {
    const h = createHarness();
    draw(h, "ellipse");
    const notices: string[] = [];
    h.editor.subscribeNotice((text) => notices.push(text));
    h.editor.setFrame(10);
    h.click(50, 30);
    const before = h.points().map((p) => p.handleOut);
    h.drag([100, 30], [150, 30]);
    expect(h.points().map((p) => p.handleOut)).toEqual(before);
    expect(notices).toHaveLength(1);
  });

  it("seçim yokken katmanı pivotundan ölçekler; Alt karşı köşeyi tutar", () => {
    const h = createHarness();
    draw(h);
    // Kutunun köşesi (şeklin noktası) değil, tutamaç ölçekler.
    h.drag([100, 60], [150, 90]);
    expect(layerOf(h)?.transform).toMatchObject({ scaleX: 2, scaleY: 2 });
    expect(h.editor.getState().selection.size).toBe(0);
    h.store.undo();
    h.drag([100, 60], [200, 120], { altKey: true });
    const corners = h.editor.getOverlay().layerBox?.corners;
    expect(corners?.[0]?.x).toBeCloseTo(0);
    expect(corners?.[0]?.y).toBeCloseTo(0);
    expect(corners?.[2]?.x).toBeCloseTo(200);
  });

  it("tek nokta için boy yok: uyarır, katmana dokunmaz", () => {
    const h = createHarness();
    draw(h);
    const notices: string[] = [];
    h.editor.subscribeNotice((text) => notices.push(text));
    h.editor.setSelection([h.points()[0]?.id ?? ""]);
    const steps = h.undoSteps();
    h.drag([300, 300], [400, 400]);
    expect(h.undoSteps()).toBe(steps);
    expect(notices).toHaveLength(1);
  });

  it("seçenek çubuğundan en ve boy", () => {
    const h = createHarness();
    draw(h);
    h.click(30, 30);
    h.editor.perform({ type: "scale", x: 1, y: 0.5 });
    expect(box(h)).toEqual([0, 15, 100, 45]);
  });

  it("kol yalnızca kayıtlı konumu değişen noktaya yazılır", () => {
    const h = createHarness();
    draw(h, "ellipse");
    const p = h.points()[0];
    const layer = layerOf(h);
    if (!p || !layer) throw new Error("şekil yok");
    const zero = { handleIn: { x: 0, y: 0 }, handleOut: { x: 0, y: 0 } };
    const doc = h.store.getState().doc;
    const at = (frame: number) => {
      const next = setPointPositions(
        doc,
        layer.id,
        new Map([[p.id, { x: 1, y: 2 }]]),
        frame,
        "linear",
        new Map([[p.id, zero]]),
      ).apply(doc);
      const l = findLayer(next, layer.id);
      return l?.type === "vector" ? l.shapes[0]?.contours[0]?.points[0] : undefined;
    };
    expect(at(0)).toMatchObject({ x: 1, y: 2, ...zero });
    expect(at(5)?.handleOut).toEqual(p.handleOut);
  });
});

describe("gradyan ve doku şekille gider", () => {
  const withFills = () => {
    const h = createHarness();
    draw(h);
    const layer = layerOf(h);
    const shape = h.shapes()[0];
    if (!layer || !shape) throw new Error("şekil yok");
    h.store.execute(
      setShapeStyle(h.store.getState().doc, layer.id, new Set([shape.id]), {
        fillGradient: { type: "linear", from: { x: 0, y: 30 }, to: { x: 100, y: 30 }, stops: [] },
        fillTexture: { textureId: "t", scale: 1, angle: 0 },
      }),
    );
    return h;
  };
  const style = (h: Harness) => h.shapes()[0]?.style;

  it("Move taşır, Scale ölçekler; şeklin bir parçası taşınınca kalır", () => {
    const h = withFills();
    h.editor.setSelection(h.points().map((p) => p.id));
    h.editor.perform({ type: "translate", dx: 10, dy: 5 });
    expect(style(h)?.fillGradient).toMatchObject({ from: { x: 10, y: 35 }, to: { x: 110, y: 35 } });
    expect(style(h)?.fillTexture).toMatchObject({ x: 10, y: 5 });
    h.editor.perform({ type: "scale", x: 2, y: 1 });
    expect(style(h)?.fillGradient).toMatchObject({
      from: { x: -40, y: 35 },
      to: { x: 160, y: 35 },
    });
    const before = style(h);
    h.editor.setSelection(
      h
        .points()
        .slice(0, 2)
        .map((p) => p.id),
    );
    h.editor.perform({ type: "translate", dx: 10, dy: 5 });
    expect(style(h)).toEqual(before);
  });

  it("canlandırılan konumda (anahtar) kayıtlı gradyan değişmez", () => {
    const h = withFills();
    const before = style(h);
    h.editor.setFrame(10);
    h.editor.setSelection(h.points().map((p) => p.id));
    h.editor.perform({ type: "translate", dx: 10, dy: 5 });
    expect(style(h)).toEqual(before);
  });
});
