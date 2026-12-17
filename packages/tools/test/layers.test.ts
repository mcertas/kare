import {
  addLayer,
  createGroupLayer,
  createVectorLayer,
  findLayer,
  IDENTITY_TRANSFORM,
  updateLayer,
  type LayerTransform,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

function activeId(h: Harness): string {
  const id = h.editor.getState().activeLayerId;
  if (id === null) throw new Error("etkin katman yok");
  return id;
}

function transformOf(h: Harness, id = activeId(h)): LayerTransform {
  const layer = findLayer(h.store.getState().doc, id);
  if (!layer) throw new Error("katman yok");
  return layer.transform;
}

function setTransform(h: Harness, patch: Partial<LayerTransform>) {
  const doc = h.store.getState().doc;
  h.store.execute(
    updateLayer(doc, activeId(h), { transform: { ...IDENTITY_TRANSFORM, ...patch } }),
  );
}

describe("dönüştürülmüş katmanda düzenleme", () => {
  it("noktalar katman koordinatında saklanır, tutamaçlar dünyada çizilir", () => {
    const h = createHarness();
    setTransform(h, { x: 100, y: 50, scaleX: 2, scaleY: 2 });
    h.editor.setTool("add-point");
    h.click(120, 70); // dünya → katman: ((120-100)/2, (70-50)/2) = (10, 10)

    expect(h.points()[0]).toMatchObject({ x: 10, y: 10 });
    expect(h.editor.getOverlay().points[0]).toMatchObject({ x: 120, y: 70 });
  });

  it("döndürülmüş katmanda sürüklemek ekrandaki yönde taşır", () => {
    const h = createHarness();
    setTransform(h, { rotation: 90 });
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.editor.setTool("move");
    h.drag([0, 0], [0, 30]); // dünyada aşağı = katmanda +x (90° döndürülmüş)

    const p = h.points()[0];
    expect(p?.x).toBeCloseTo(30);
    expect(p?.y).toBeCloseTo(0);
  });

  it("tıklama toleransı ekranda sabittir", () => {
    const h = createHarness();
    setTransform(h, { scaleX: 10, scaleY: 10 });
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.editor.setTool("select");
    h.key("Escape");
    h.click(5, 0); // 5 piksel: tolerans (6) içinde
    expect(h.editor.getState().selection.size).toBe(1);
    h.click(20, 0); // 20 piksel uzakta: boşluk
    expect(h.editor.getState().selection.size).toBe(0);
  });

  it("kilitli veya gizli grubun içindeki katmanda araçlar çalışmaz", () => {
    const h = createHarness();
    const inner = createVectorLayer("İç");
    const group = { ...createGroupLayer("G", [inner]), locked: true };
    h.store.execute(addLayer(h.store.getState().doc, group, null, 1));
    h.editor.setActiveLayer(inner.id);
    h.editor.setTool("add-point");
    h.click(10, 10);
    expect(h.shapes()).toHaveLength(0);
    expect(h.undoSteps()).toBe(1);
  });

  it("etkin katmanı değiştirmek seçimi temizler", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    expect(h.editor.getState().selection.size).toBe(1);
    const other = createVectorLayer("B");
    h.store.execute(addLayer(h.store.getState().doc, other, null, 1));
    h.editor.setActiveLayer(other.id);
    expect(h.editor.getState().selection.size).toBe(0);
  });
});

describe("Katman dönüştür aracı", () => {
  /** (0,0)–(100,100) kare; pivot (50,50). */
  function withSquare() {
    const h = createHarness();
    h.editor.setTool("add-point");
    for (const [x, y] of [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ] as const) {
      h.click(x, y);
    }
    h.key("Escape");
    setTransform(h, { pivotX: 50, pivotY: 50 });
    h.editor.setTool("transform-layer");
    return h;
  }

  it("kutunun içinden sürüklemek katmanı taşır; tek undo adımıdır", () => {
    const h = withSquare();
    const before = h.undoSteps();
    h.drag([30, 30], [70, 50]);
    expect(transformOf(h)).toMatchObject({ x: 40, y: 20 });
    expect(h.undoSteps()).toBe(before + 1);
    // Noktalar katman koordinatında değişmez.
    expect(h.points()[0]).toMatchObject({ x: 0, y: 0 });
  });

  it("döndürme tutamacı pivot etrafında döndürür; Shift 15° adımlara oturtur", () => {
    const h = withSquare();
    const box = h.editor.getOverlay().layerBox;
    expect(box?.rotateHandle).toMatchObject({ x: 50 });
    // Tutamaç pivotun tam üstünde; pivotun sağına sürüklemek 90° döndürür.
    h.drag([box?.rotateHandle?.x ?? 0, box?.rotateHandle?.y ?? 0], [150, 52], { shiftKey: true });
    expect(transformOf(h).rotation).toBe(90);
  });

  it("zoom değişince tutamaç ekranda aynı uzaklıkta kalır ve hemen tıklanabilir", () => {
    const h = withSquare();
    h.editor.setViewPixelSize(2); // %50 zoom: 1 ekran pikseli = 2 birim
    const handle = h.editor.getOverlay().layerBox?.rotateHandle;
    expect(handle?.y).toBeCloseTo(-56); // üst kenar (0) − 28 piksel × 2
    // Fare hareket etmeden doğrudan tutamaca basıp sürükle.
    h.drag([handle?.x ?? 0, handle?.y ?? 0], [200, 50], { pixelSize: 2 });
    expect(transformOf(h).rotation).toBeCloseTo(90);
  });

  it("köşeyi sürüklemek pivot etrafında orantılı ölçekler", () => {
    const h = withSquare();
    h.drag([100, 100], [150, 150]); // pivottan uzaklık 2 katına çıkar
    expect(transformOf(h).scaleX).toBeCloseTo(2);
    expect(transformOf(h).scaleY).toBeCloseTo(2);
  });

  it("pivotu taşımak katmanın görüntüsünü değiştirmez", () => {
    const h = withSquare();
    setTransform(h, { pivotX: 50, pivotY: 50, rotation: 30, scaleX: 1.5, scaleY: 1.5 });
    const cornerBefore = h.editor.getOverlay().layerBox?.corners[2];
    const pivot = h.editor.getOverlay().layerBox?.pivot ?? { x: 0, y: 0 };
    h.drag([pivot.x, pivot.y], [pivot.x + 40, pivot.y - 10]);

    const after = h.editor.getOverlay().layerBox;
    expect(after?.pivot.x).toBeCloseTo(pivot.x + 40);
    expect(after?.pivot.y).toBeCloseTo(pivot.y - 10);
    expect(after?.corners[2]?.x).toBeCloseTo(cornerBefore?.x ?? NaN);
    expect(after?.corners[2]?.y).toBeCloseTo(cornerBefore?.y ?? NaN);
  });

  it("grubu dönüştürmek alt katmanları da etkiler", () => {
    const h = createHarness();
    const child = createVectorLayer("Çocuk");
    const group = createGroupLayer("G", [child]);
    h.store.execute(addLayer(h.store.getState().doc, group, null, 1));
    h.editor.setActiveLayer(child.id);
    h.editor.setTool("add-point");
    h.click(0, 0);

    h.editor.setActiveLayer(group.id);
    h.editor.setTool("transform-layer");
    // (0,0) pivotun üstü olurdu (pivot taşınırdı); kutunun içinden başla.
    h.drag([10, 10], [35, 15]);
    expect(transformOf(h, group.id)).toMatchObject({ x: 25, y: 5 });

    h.editor.setActiveLayer(child.id);
    h.editor.setTool("select");
    h.editor.setShowAllPoints(true);
    expect(h.editor.getOverlay().points[0]).toMatchObject({ x: 25, y: 5 });
  });

  it("kilitli katman dönüştürülemez", () => {
    const h = withSquare();
    h.store.execute(updateLayer(h.store.getState().doc, activeId(h), { locked: true }));
    h.drag([30, 30], [70, 50]);
    expect(transformOf(h)).toMatchObject({ x: 0, y: 0 });
    expect(h.editor.getOverlay().layerBox).toBeNull();
  });
});
