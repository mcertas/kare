import { createDocument, findLayer, setLayerTiming, setLayerValues } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

function activeId(h: Harness): string {
  const id = h.editor.getState().activeLayerId;
  if (id === null) throw new Error();
  return id;
}

/** Etkin katmanın sahnede çözülmüş ilk şeklinin noktaları (geçerli karede). */
function resolvedPoints(h: Harness) {
  const layer = h.editor.getScene().layers.find((l) => l.id === activeId(h));
  return layer?.kind === "vector" ? (layer.shapes[0]?.contours[0]?.points ?? []) : [];
}

function withLine() {
  const h = createHarness();
  h.editor.setTool("add-point");
  h.click(0, 0);
  h.click(100, 0);
  h.key("Escape");
  return h;
}

describe("editörde animasyon", () => {
  it("geçerli kare doküman süresiyle sınırlıdır", () => {
    const h = createHarness();
    h.editor.setFrame(-5);
    expect(h.editor.getState().frame).toBe(0);
    h.editor.setFrame(10_000);
    // Son kare süredir (v2.27).
    expect(h.editor.getState().frame).toBe(240);
    h.editor.setFrame(12.4);
    expect(h.editor.getState().frame).toBe(12);
  });

  it("0 dışındaki karede nokta taşımak anahtar oluşturur; 0. kare değişmez", () => {
    const h = withLine();
    h.editor.setFrame(24);
    h.editor.setTool("select");
    h.drag([100, 0], [100, 50]);

    expect(h.points()[1]).toMatchObject({ x: 100, y: 0 }); // kayıtlı konum aynı
    expect(resolvedPoints(h)[1]).toMatchObject({ x: 100, y: 50 });
    h.editor.setFrame(12);
    expect(resolvedPoints(h)[1]).toMatchObject({ x: 100, y: 25 });
    h.editor.setFrame(0);
    expect(resolvedPoints(h)[1]).toMatchObject({ x: 100, y: 0 });
  });

  it("araçlar canlandırılmış konumu kullanır: seçim, sürükleme ve tıklama", () => {
    const h = withLine();
    h.editor.setFrame(24);
    h.editor.setTool("select");
    h.drag([100, 0], [100, 50]);
    h.key("Escape");

    // 24. karede nokta (100,50)'de: oraya tıklamak onu seçer, (100,0) boştur.
    h.click(100, 50);
    expect(h.editor.getState().selection.size).toBe(1);
    h.drag([100, 50], [110, 50]);
    expect(resolvedPoints(h)[1]).toMatchObject({ x: 110, y: 50 });
    expect(h.undoSteps()).toBeGreaterThan(0);
  });

  it("kol düzenlemek başka karedeki konumu kayıtlı konuma yazmaz", () => {
    const h = withLine();
    h.editor.setFrame(24);
    h.editor.setTool("select");
    h.drag([100, 0], [100, 50]);
    h.editor.setTool("curve");
    h.click(100, 50);
    h.drag([100, 50], [130, 50], { altKey: true });

    expect(h.points()[1]).toMatchObject({ x: 100, y: 0, mode: "symmetric" });
    expect(h.points()[1]?.handleOut).toEqual({ x: 30, y: 0 });
  });

  it("katman dönüştürme geçerli kareye anahtar yazar; tek undo adımıdır", () => {
    const h = withLine();
    h.editor.setTool("transform-layer");
    h.editor.setFrame(10);
    const before = h.undoSteps();
    h.drag([50, 10], [80, 10]);
    expect(h.undoSteps()).toBe(before + 1);

    const id = activeId(h);
    const channel = h.store.getState().doc.animation.layers[id]?.x;
    expect(channel?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, 0],
      [10, 30],
    ]);
    expect(findLayer(h.store.getState().doc, id)?.transform.x).toBe(0);
  });

  it("canlandırılmış katmanın pivotu taşınamaz", () => {
    // Yüksekliği olan şekil: düz çizgide döndürme tutamacı pivotun üstüne düşer.
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    const id = activeId(h);
    h.store.execute(setLayerValues(h.store.getState().doc, id, { rotation: 45 }, 10));
    h.editor.setTool("transform-layer");
    const pivot = h.editor.getOverlay().layerBox?.pivot ?? { x: 0, y: 0 };
    const before = h.undoSteps();
    h.drag([pivot.x, pivot.y], [pivot.x + 40, pivot.y]);
    expect(h.undoSteps()).toBe(before);
  });

  it("yeni anahtarlar seçili geçiş türünü kullanır", () => {
    const h = withLine();
    h.editor.setInterpolation("ease");
    h.editor.setFrame(5);
    h.editor.setTool("select");
    h.drag([0, 0], [0, 10]);
    const channel = Object.values(h.store.getState().doc.animation.points)[0];
    expect(channel?.keys.map((k) => k.interpolation)).toEqual(["ease", "ease"]);
  });
});

describe("doküman değişince", () => {
  it("dosya açılınca kare yeni süreye sığar ve etkin katman yenisine geçer", () => {
    const h = createHarness();
    h.editor.setFrame(200);
    const opened = createDocument({ duration: 48 });
    h.store.reset(opened);
    expect(h.editor.getState().frame).toBe(48);
    expect(h.editor.getState().activeLayerId).toBe(opened.layers[0]?.id);
  });
});

describe("katman zamanı ile düzenleme", () => {
  it("zamanı kaydırılmış katmanda anahtar katmanın kendi karesine yazılır", () => {
    const h = withLine();
    const id = activeId(h);
    h.store.execute(setLayerTiming(h.store.getState().doc, id, { offset: 10, speed: 1 }));
    h.editor.setFrame(30);
    h.editor.setTool("select");
    h.drag([100, 0], [100, 40]);
    const channels = h.store.getState().doc.animation.points;
    const frames = Object.values(channels).flatMap((c) => c.keys.map((k) => k.frame));
    expect(frames).toContain(20);
    expect(frames).not.toContain(30);
    expect(resolvedPoints(h)[1]).toMatchObject({ x: 100, y: 40 });
  });
});

describe("düz çizgide Transform Layer", () => {
  it("döndürme tutamacı pivotun üstüne düşmez; pivot taşınabilir", () => {
    const h = withLine();
    h.editor.setTool("transform-layer");
    const box = h.editor.getOverlay().layerBox;
    expect(box?.pivot).toMatchObject({ x: 50, y: 0 });
    expect(box?.rotateHandle?.y).toBeLessThan(-20);
    h.drag([50, 0], [70, 30]);
    const t = h.store.getState().doc.layers[0]?.transform;
    expect([t?.pivotX, t?.pivotY]).toEqual([70, 30]);
  });
});
