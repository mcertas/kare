import { transformPoint, vec2, type Vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  nextLayerName,
  addLayer,
  canMoveLayer,
  createDocument,
  createGroupLayer,
  createImageLayer,
  createVectorLayer,
  deleteLayer,
  evaluate,
  flattenLayers,
  hitTestScene,
  IDENTITY_TRANSFORM,
  isLayerEditable,
  layerLocalBounds,
  layerMatrix,
  layerWorldMatrix,
  moveLayer,
  updateLayer,
  type KareDocument,
  type Layer,
  type LayerTransform,
} from "../src";
import { shape } from "./fixtures";

const t = (patch: Partial<LayerTransform>): LayerTransform => ({ ...IDENTITY_TRANSFORM, ...patch });

function expectPoint(actual: Vec2, expected: Vec2) {
  expect(actual.x).toBeCloseTo(expected.x, 9);
  expect(actual.y).toBeCloseTo(expected.y, 9);
}

function docOf(...layers: Layer[]): KareDocument {
  return { ...createDocument(), layers };
}

const names = (doc: KareDocument) =>
  flattenLayers(doc.layers).map(({ layer, depth }) => `${"-".repeat(depth)}${layer.name}`);

describe("layerMatrix", () => {
  it("varsayılan dönüşüm birim matristir", () => {
    expectPoint(transformPoint(layerMatrix(IDENTITY_TRANSFORM), vec2(3, 4)), vec2(3, 4));
  });

  it("pivot etrafında döndürür ve ölçekler, sonra taşır", () => {
    const m = layerMatrix(t({ x: 10, rotation: 90, scaleX: 2, scaleY: 2, pivotX: 5, pivotY: 5 }));
    // Pivot yerinde kalır, yalnızca taşınır.
    expectPoint(transformPoint(m, vec2(5, 5)), vec2(15, 5));
    // (6,5) pivotun 1 sağında: 2 kat ölçek, 90° saat yönü → pivotun 2 altına.
    expectPoint(transformPoint(m, vec2(6, 5)), vec2(15, 7));
  });
});

describe("iç içe gruplar", () => {
  // 3 seviye: dış grup (taşı) → orta grup (90° döndür) → iç grup (2 kat ölçek) → vektör.
  const vector = { ...createVectorLayer("V"), shapes: [shape("s", [[1, 0]])] };
  const inner = { ...createGroupLayer("İç", [vector]), transform: t({ scaleX: 2, scaleY: 2 }) };
  const middle = { ...createGroupLayer("Orta", [inner]), transform: t({ rotation: 90 }) };
  const outer = { ...createGroupLayer("Dış", [middle]), transform: t({ x: 100, y: 50 }) };
  const doc = docOf(outer);

  it("dünya matrisi dönüşümleri içten dışa uygular", () => {
    // (1,0) → ölçek → (2,0) → 90° → (0,2) → taşı → (100,52)
    expectPoint(transformPoint(layerWorldMatrix(doc, vector.id), vec2(1, 0)), vec2(100, 52));
  });

  it("evaluate aynı matrisi üretir ve ağacı çizim sırasıyla düzleştirir", () => {
    const scene = evaluate(doc, 0);
    expect(scene.layers.map((l) => l.kind)).toEqual(["group", "group", "group", "vector"]);
    const resolved = scene.layers[3];
    if (!resolved) throw new Error();
    expectPoint(transformPoint(resolved.matrix, vec2(1, 0)), vec2(100, 52));
    expect(resolved.parentId).toBe(inner.id);
  });

  it("hit-test dönüştürülmüş noktayı dünya koordinatından bulur", () => {
    const hit = hitTestScene(evaluate(doc, 0), vec2(101, 52), 3);
    expect(hit).toMatchObject({ kind: "point", layerId: vector.id, pointId: "s.p0" });
    // Tolerans ekranda sabittir: katman 2 kat büyütülmüş olsa da 3 birimden uzak isabet etmez.
    expect(hitTestScene(evaluate(doc, 0), vec2(104, 52), 3)).toBeNull();
  });

  it("saydamlık ve görünürlük alt katmanlara geçer", () => {
    const faded = docOf({ ...outer, opacity: 0.5, visible: false });
    const resolved = evaluate(faded, 0).layers[3];
    expect(resolved?.opacity).toBe(0.5);
    expect(resolved?.visible).toBe(false);
  });

  it("gizli veya kilitli grubun içi düzenlenemez", () => {
    expect(isLayerEditable(doc, vector.id)).toBe(true);
    expect(isLayerEditable(docOf({ ...outer, locked: true }), vector.id)).toBe(false);
    expect(isLayerEditable(docOf({ ...outer, visible: false }), vector.id)).toBe(false);
  });

  it("grup sınırı alt katmanların dönüştürülmüş sınırlarını kapsar", () => {
    const image = { ...createImageLayer("R", "data:", 10, 20), transform: t({ x: 5 }) };
    expect(layerLocalBounds(createGroupLayer("G", [image]))).toEqual({
      x: 5,
      y: 0,
      width: 10,
      height: 20,
    });
  });
});

describe("katman komutları", () => {
  const a = createVectorLayer("A");
  const b = createVectorLayer("B");
  const g = createGroupLayer("G", [createVectorLayer("G1")]);

  it("addLayer ve deleteLayer geri alınabilir", () => {
    const doc = docOf(a);
    const add = addLayer(doc, b, null, 1);
    const added = add.apply(doc);
    expect(names(added)).toEqual(["A", "B"]);
    expect(add.revert(added)).toEqual(doc);

    const del = deleteLayer(added, a.id);
    expect(names(del.apply(added))).toEqual(["B"]);
  });

  it("updateLayer iç içe katmanı değiştirir, diğer dalları aynı nesne bırakır", () => {
    const doc = docOf(a, g);
    const child = g.children[0];
    if (!child) throw new Error();
    const next = updateLayer(doc, child.id, { name: "Yeni", opacity: 0.3 }).apply(doc);
    expect(names(next)).toEqual(["A", "G", "-Yeni"]);
    expect(next.layers[0]).toBe(a);
  });

  it("moveLayer üstüne, altına ve gruba taşır", () => {
    const doc = docOf(a, b, g);
    expect(names(moveLayer(doc, a.id, b.id, "above").apply(doc))).toEqual(["B", "A", "G", "-G1"]);
    expect(names(moveLayer(doc, g.id, a.id, "below").apply(doc))).toEqual(["G", "-G1", "A", "B"]);
    expect(names(moveLayer(doc, a.id, g.id, "into").apply(doc))).toEqual(["B", "G", "-G1", "-A"]);
  });

  it("katman kendi içine veya vektör katmanının içine taşınamaz", () => {
    const doc = docOf(a, g);
    const child = g.children[0];
    if (!child) throw new Error();
    expect(canMoveLayer(doc, g.id, child.id, "above")).toBe(false);
    expect(canMoveLayer(doc, g.id, g.id, "into")).toBe(false);
    expect(canMoveLayer(doc, g.id, a.id, "into")).toBe(false);
    expect(() => moveLayer(doc, g.id, a.id, "into")).toThrow();
  });
});

describe("yeni katman adları (v2.16)", () => {
  it("her tür kendi sayacıyla; en büyük numaranın bir fazlası", () => {
    const layers = [
      createVectorLayer("Layer 1"),
      createVectorLayer("Text 4"),
      createGroupLayer("Group", [createVectorLayer("Layer 3"), createVectorLayer("Layer x")]),
    ];
    expect(nextLayerName(layers, "Layer")).toBe("Layer 4");
    expect(nextLayerName(layers, "Text")).toBe("Text 5");
    expect(nextLayerName(layers, "Skeleton")).toBe("Skeleton 1");
  });
});
