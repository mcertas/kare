import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  bindLayer,
  canFlexiBind,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createImageLayer,
  createRasterLayer,
  evaluate,
  findLayer,
  flexiBindLayer,
  IDENTITY_TRANSFORM,
  setBoneValues,
  wrapInWarpLayer,
  type BoneLayer,
  type KareDocument,
  type ResolvedImageLayer,
} from "../src";

// Resmi kemiklerle bükme (v2.3): esnek bağlı resim ve raster katmanlarının ızgara noktaları
// vektör noktaları gibi yakındaki kemikleri izler.

/** Üst kol (0,0)→(100,0), alt kol ondan 100 birim; 200×20'lik resim kolu örter (y: −10…10). */
function arm(kind: "image" | "raster" = "image"): KareDocument {
  const upper = createBone({ length: 100 }, "ust");
  const lower = createBone({ parentId: "ust", x: 100, length: 100 }, "alt");
  const base =
    kind === "image"
      ? createImageLayer("Kol", "data:image/png;base64,", 200, 20)
      : { ...createRasterLayer("Kol", { width: 200, height: 20 }) };
  const picture = { ...base, id: "kol", transform: { ...IDENTITY_TRANSFORM, y: -10 } };
  const rig: BoneLayer = {
    ...createBoneLayer("İskelet"),
    id: "iskelet",
    bones: [upper, lower],
    children: [picture],
  };
  let doc: KareDocument = { ...createDocument(), layers: [rig] };
  doc = flexiBindLayer(doc, "kol", null).apply(doc);
  return doc;
}

function imageAt(doc: KareDocument, frame: number): ResolvedImageLayer {
  const layer = evaluate(doc, frame).layers.find((l) => l.id === "kol");
  if (layer?.kind !== "image") throw new Error("resim yok");
  return layer;
}

/** Izgaranın (i, j) noktasının sayfadaki yeri. */
function meshPoint(layer: ResolvedImageLayer, i: number, j: number) {
  const mesh = layer.mesh;
  if (!mesh) throw new Error("ızgara yok");
  const p = mesh.points[j * (mesh.cols + 1) + i];
  if (!p) throw new Error(`nokta yok: ${i}, ${j}`);
  return transformPoint(layer.matrix, p);
}

function expectNear(p: { x: number; y: number }, x: number, y: number, tolerance = 1) {
  expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(tolerance);
}

describe("resmi kemiklerle bükme", () => {
  it("resim ve raster esnek bağlanabilir; grup bağlanamaz", () => {
    const doc = arm();
    expect(canFlexiBind(findLayer(doc, "kol"))).toBe(true);
    expect(canFlexiBind(createGroupLayer("G", []))).toBe(false);
    const rig = doc.layers[0] as BoneLayer;
    expect(rig.flexiBindings?.["kol"]).toBeNull();
    const withGroup: KareDocument = {
      ...doc,
      layers: [{ ...rig, children: [...rig.children, { ...createGroupLayer("G", []), id: "g" }] }],
    };
    expect(() => flexiBindLayer(withGroup, "g", null)).toThrow(/flexi-bound/);
  });

  it("dinlenme duruşunda ızgara resmin kendisi (yerinde)", () => {
    const layer = imageAt(arm(), 0);
    const mesh = layer.mesh;
    expect(mesh).not.toBeNull();
    expect(mesh?.cols).toBe(24);
    expect(mesh?.rows).toBe(2);
    expectNear(meshPoint(layer, 0, 0), 0, -10, 1e-6);
    expectNear(meshPoint(layer, 24, 2), 200, 10, 1e-6);
  });

  it("dirsek bükülünce ucu alt kemikle gider, başı yerinde kalır", () => {
    let doc = arm();
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    const layer = imageAt(doc, 10);
    // Alt kolun ucu (200, −10) → eklem etrafında 90°: (110, 100).
    expectNear(meshPoint(layer, 24, 0), 110, 100);
    expectNear(meshPoint(layer, 24, 2), 90, 100);
    // Üst kolun başı yerinde.
    expectNear(meshPoint(layer, 0, 0), 0, -10);
    // Eklemde (100, 10) iki kemiğin ortası: vektör noktalarıyla aynı sonuç (95, 5).
    const joint = meshPoint(layer, 12, 2);
    expect(joint.x).toBeCloseTo(95, 6);
    expect(joint.y).toBeCloseTo(5, 6);
  });

  it("raster katmanı da bükülür", () => {
    let doc = arm("raster");
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    expectNear(meshPoint(imageAt(doc, 10), 24, 0), 110, 100);
  });

  it("katı bağlama esnek bağı kaldırır; resim bütün olarak döner", () => {
    let doc = arm();
    doc = bindLayer(doc, "kol", "ust").apply(doc);
    expect((doc.layers[0] as BoneLayer).flexiBindings?.["kol"]).toBeUndefined();
    doc = setBoneValues(doc, "iskelet", "ust", { angle: 90 }, 10).apply(doc);
    const layer = imageAt(doc, 10);
    expect(layer.mesh).toBeNull();
    // Resmin köşesi (200, −10) kökün etrafında 90°: (10, 200).
    expectNear(transformPoint(layer.matrix, { x: 200, y: 0 }), 10, 200, 1e-6);
  });

  it("üstünde warp varken kemik bükümü de korunur", () => {
    let doc = arm();
    doc = wrapInWarpLayer(doc, "kol", "Warp").command.apply(doc);
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    // Warp dinlenmede (bükümsüz): sonuç yalnızca kemiklerle aynı.
    expectNear(meshPoint(imageAt(doc, 10), 24, 0), 110, 100);
  });
});

describe("resimde boyanmış ağırlıklar (v2.14)", () => {
  it("boyanmış ızgara noktası otomatik ağırlığın yerine geçer ve o kemiği izler", async () => {
    const { imageGridPointId, setPointWeights } = await import("../src");
    const base = arm();
    const auto = imageAt(base, 0).boneWeights;
    expect(auto?.length).toBeGreaterThan(0);
    // Sol üst köşe (0. nokta) normalde üst kolu izler; alt kola boyanır.
    const id = imageGridPointId("kol", 0);
    const painted = setPointWeights(base, "kol", new Map([[id, { alt: 1 }]])).apply(base);
    expect(imageAt(painted, 0).boneWeights?.[0]).toEqual({ alt: 1 });
    // Alt kol 5. karede 90° döner: boyanan nokta onunla döner, öteki köşe yerinde kalır.
    const bent = setBoneValues(painted, "iskelet", "alt", { angle: 90 }, 5).apply(painted);
    const before = meshPoint(imageAt(bent, 0), 0, 0);
    const after = meshPoint(imageAt(bent, 5), 0, 0);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(50);
    const unpainted = setBoneValues(base, "iskelet", "alt", { angle: 90 }, 5).apply(base);
    const still = meshPoint(imageAt(unpainted, 5), 0, 0);
    // Boyanmamış hâlde köşe üst kolu izler; alt kolun otomatik payı küçüktür.
    expect(Math.hypot(still.x - before.x, still.y - before.y)).toBeLessThan(5);
  });
});
