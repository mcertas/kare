import { describe, expect, it } from "vitest";
import {
  actionView,
  addAction,
  commitActionView,
  copyLayer,
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createImageLayer,
  createPoint,
  createShape,
  createVectorLayer,
  createWarpLayer,
  createWarpMesh,
  deleteLayer,
  evaluate,
  findLayer,
  fitWarpMesh,
  pasteLayer,
  resetWarpPoints,
  resizeWarpMesh,
  setBoneValues,
  setWarpPointPositions,
  warpAffine,
  warpField,
  warpPoint,
  wrapInWarpLayer,
  type KareDocument,
  type Layer,
  type ResolvedVectorLayer,
  type WarpLayer,
  type WarpMesh,
} from "../src";

const RECT = { x: 0, y: 0, width: 300, height: 300 };

/** 3×3 hücreli ızgara; nokta kimlikleri `m<i>_<j>`. */
function mesh(): WarpMesh {
  const base = createWarpMesh(RECT, 3, 3);
  return {
    ...base,
    points: base.points.map((p, k) => ({ ...p, id: `m${k % 4}_${Math.floor(k / 4)}` })),
  };
}

function face(): Layer {
  return {
    ...createVectorLayer("Yüz"),
    id: "yuz",
    shapes: [
      createShape([
        { ...createPoint(150, 150, "burun"), handleOut: { x: 20, y: 0 }, mode: "smooth" },
        createPoint(100, 80, "goz"),
      ]),
    ],
  };
}

function warpDoc(children: readonly Layer[] = [face()]): KareDocument {
  const warp: WarpLayer = { ...createWarpLayer("Warp", mesh(), children), id: "warp" };
  return { ...createDocument(), layers: [warp] };
}

function vectorAt(doc: KareDocument, frame: number, id = "yuz"): ResolvedVectorLayer {
  const layer = evaluate(doc, frame).layers.find((l) => l.id === id);
  if (layer?.kind !== "vector") throw new Error("vektör katmanı yok");
  return layer;
}

function pointAt(doc: KareDocument, frame: number, pointId: string, layerId = "yuz") {
  for (const shape of vectorAt(doc, frame, layerId).shapes) {
    for (const contour of shape.contours) {
      const p = contour.points.find((q) => q.id === pointId);
      if (p) return p;
    }
  }
  throw new Error(`nokta yok: ${pointId}`);
}

function moveMesh(doc: KareDocument, moves: Record<string, { x: number; y: number }>, frame = 0) {
  return setWarpPointPositions(doc, "warp", new Map(Object.entries(moves)), frame, "linear").apply(
    doc,
  );
}

/** Izgaranın her noktasını `f` ile taşır. */
function mapMesh(doc: KareDocument, f: (p: { x: number; y: number }) => { x: number; y: number }) {
  const warp = findLayer(doc, "warp") as WarpLayer;
  return moveMesh(doc, Object.fromEntries(warp.mesh.points.map((p) => [p.id, f(p)])));
}

describe("warp ızgarası", () => {
  it("dinlenmedeki ızgara hiçbir şeyi değiştirmez", () => {
    const doc = warpDoc();
    expect(warpField(mesh(), mesh().points)).toBeNull();
    const layer = vectorAt(doc, 0);
    expect(layer.pointDeforms.size).toBe(0);
    expect(pointAt(doc, 0, "burun")).toMatchObject({ x: 150, y: 150 });
  });

  it("doğrusal bükümler (kaydırma, ölçek, eğme) tam korunur; kollar da döner", () => {
    const f = (p: { x: number; y: number }) => ({
      x: 2 * p.x + 0.5 * p.y + 10,
      y: p.y - 0.25 * p.x,
    });
    const doc = mapMesh(warpDoc(), f);
    const nose = pointAt(doc, 0, "burun");
    expect(nose.x).toBeCloseTo(f({ x: 150, y: 150 }).x, 9);
    expect(nose.y).toBeCloseTo(f({ x: 150, y: 150 }).y, 9);
    // Kol (20, 0) doğrusal kısımla döner: (40, -5).
    expect(nose.handleOut.x).toBeCloseTo(40, 9);
    expect(nose.handleOut.y).toBeCloseTo(-5, 9);
  });

  it("ızgara köşesindeki nokta köşeyle birlikte tam taşınır", () => {
    const m = mesh();
    const moved = m.points.map((p) => (p.id === "m1_1" ? { ...p, x: 130, y: 70 } : p));
    const field = warpField(m, moved);
    if (!field) throw new Error("büküm yok");
    const at = warpPoint(field, { x: 100, y: 100 });
    expect(at.x).toBeCloseTo(130, 9);
    expect(at.y).toBeCloseTo(70, 9);
  });

  it("hücre sınırlarında büküm ve eğimi süreklidir; dışarıda kenara bağlanır", () => {
    const m = mesh();
    const moved = m.points.map((p) => (p.id === "m1_1" ? { ...p, x: 140, y: 60 } : p));
    const field = warpField(m, moved);
    if (!field) throw new Error("büküm yok");
    const e = 1e-6;
    for (const p of [
      { x: 100, y: 50 },
      { x: 50, y: 200 },
      { x: 200, y: 100 },
    ]) {
      const a = warpAffine(field, { x: p.x - e, y: p.y - e });
      const b = warpAffine(field, { x: p.x + e, y: p.y + e });
      for (let k = 0; k < 4; k++) expect(a[k]).toBeCloseTo(b[k] ?? 0, 4);
    }
    // Izgaranın hemen içi ve dışı aynı yere gider (yırtılma yok).
    const inside = warpPoint(field, { x: 300 - e, y: 120 });
    const outside = warpPoint(field, { x: 300 + e, y: 120 });
    expect(inside.x).toBeCloseTo(outside.x, 4);
    expect(inside.y).toBeCloseTo(outside.y, 4);
  });

  it("warp katmanının dönüşümü ve iç içe grup/kemik katmanı hesaba katılır", () => {
    const rig = {
      ...createBoneLayer("İskelet", [
        { ...createGroupLayer("Grup", [face()]), transform: { ...face().transform, x: 50 } },
      ]),
      bones: [createBone({}, "kemik")],
    };
    let doc = warpDoc([rig]);
    doc = {
      ...doc,
      layers: doc.layers.map((l) => ({ ...l, transform: { ...l.transform, x: 1000 } })),
    };
    // Bütün ızgara 7 birim aşağı: yüz (warp koordinatında 200,150) dünyada 1200,157 olur.
    doc = mapMesh(doc, (p) => ({ x: p.x, y: p.y + 7 }));
    const layer = vectorAt(doc, 0);
    const nose = pointAt(doc, 0, "burun");
    const world = {
      x: layer.matrix[0] * nose.x + layer.matrix[2] * nose.y + layer.matrix[4],
      y: layer.matrix[1] * nose.x + layer.matrix[3] * nose.y + layer.matrix[5],
    };
    expect(world.x).toBeCloseTo(1200, 9);
    expect(world.y).toBeCloseTo(157, 9);
  });
});

describe("warp komutları", () => {
  it("ızgara noktaları otomatik anahtar kuralıyla taşınır", () => {
    let doc = moveMesh(warpDoc(), { m1_1: { x: 110, y: 100 } });
    expect((findLayer(doc, "warp") as WarpLayer).mesh.points[5]).toMatchObject({ x: 110 });
    expect(doc.animation.points["m1_1"]).toBeUndefined();
    doc = moveMesh(doc, { m1_1: { x: 130, y: 100 } }, 10);
    expect(doc.animation.points["m1_1"]?.keys.map((k) => k.frame)).toEqual([0, 10]);
    const at5 = evaluate(doc, 5).layers.find((l) => l.kind === "warp");
    expect(at5?.kind === "warp" && at5.mesh.points[5]?.x).toBeCloseTo(120, 9);
  });

  it("katmanı warp katmanına sarar; ızgara katmanın sınırını kaplar; geri alınır", () => {
    const doc: KareDocument = { ...createDocument(), layers: [face()] };
    const { command, layerId } = wrapInWarpLayer(doc, "yuz", "Warp", 2);
    const next = command.apply(doc);
    const warp = next.layers[0];
    if (warp?.type !== "warp") throw new Error("warp yok");
    expect(warp.id).toBe(layerId);
    expect(warp.children.map((c) => c.id)).toEqual(["yuz"]);
    expect(warp.mesh.points).toHaveLength(9);
    // Yüz sınırı (100,80)–(170,150) (kol dahil); %10 pay.
    expect(warp.mesh.x).toBeCloseTo(93, 9);
    expect(warp.mesh.width).toBeCloseTo(84, 9);
    expect(command.revert(next).layers).toBe(doc.layers);
  });

  it("silinince ızgara kanalları silinir; kopyalanınca yeni kimliklere taşınır", () => {
    const doc = moveMesh(warpDoc(), { m1_1: { x: 130, y: 100 } }, 10);
    const removed = deleteLayer(doc, "warp").apply(doc);
    expect(removed.animation.points["m1_1"]).toBeUndefined();
    const clip = copyLayer(doc, "warp");
    if (!clip) throw new Error("pano yok");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = findLayer(command.apply(doc), layerId) as WarpLayer;
    const newId = pasted.mesh.points[5]?.id ?? "";
    expect(newId).not.toBe("m1_1");
    expect(command.apply(doc).animation.points[newId]?.keys).toHaveLength(2);
  });
});

describe("kafa dönüşü (kabul ölçütü)", () => {
  /**
   * Kadran kemiği iki aksiyonu sürer: 0° → 45° "Sağa dön", 0° → -45° "Sola dön". Aksiyonlarda
   * ızgaranın orta sütunları yana kayar; dinlenme duruşu (kadran 0°) ortadaki pozdur.
   */
  function headTurn(): KareDocument {
    const dial = {
      ...createBoneLayer("Kadran"),
      id: "kadranlar",
      bones: [createBone({}, "kadran")],
    };
    let doc: KareDocument = { ...warpDoc(), layers: [dial, ...warpDoc().layers] };
    for (const [id, to, dx] of [
      ["sag", 45, 40],
      ["sol", -45, -40],
    ] as const) {
      doc = addAction(doc, {
        ...createAction(id, { boneId: "kadran", from: 0, to }, 10),
        id,
      }).apply(doc);
      let view = actionView(doc, id);
      const moves = new Map(
        ["m1_1", "m2_1", "m1_2", "m2_2"].map((pid) => {
          const p = (findLayer(view, "warp") as WarpLayer).mesh.points.find((q) => q.id === pid);
          return [pid, { x: (p?.x ?? 0) + dx, y: p?.y ?? 0 }];
        }),
      );
      view = setWarpPointPositions(view, "warp", moves, 10, "linear").apply(view);
      doc = commitActionView(doc, id, view, "Turn").apply(doc);
    }
    return doc;
  }

  const turned = (doc: KareDocument, angle: number) =>
    setBoneValues(doc, "kadranlar", "kadran", { angle }, 5, "Dial", "linear").apply(doc);

  it("tek kadranla sol, orta ve sağ pozlar arasında akıcı geçer", () => {
    const doc = headTurn();
    expect(pointAt(doc, 0, "burun").x).toBeCloseTo(150, 9);
    const right = pointAt(turned(doc, 45), 5, "burun").x;
    expect(right).toBeGreaterThan(180);
    // Sol poz sağın aynası; yarım kadran yarım dönüş (büküm yer değiştirmelerde doğrusal).
    expect(pointAt(turned(doc, -45), 5, "burun").x).toBeCloseTo(300 - right, 9);
    expect(pointAt(turned(doc, 22.5), 5, "burun").x).toBeCloseTo((150 + right) / 2, 9);
    // Aralığın dışında uçtaki pozda kalır.
    expect(pointAt(turned(doc, 90), 5, "burun").x).toBeCloseTo(right, 9);
    // Kadran açısıyla burun tekdüze (sıçramadan) ilerler.
    let previous = -Infinity;
    for (let angle = -45; angle <= 45; angle += 5) {
      const x = pointAt(turned(doc, angle), 5, "burun").x;
      expect(x).toBeGreaterThan(previous);
      previous = x;
    }
  });
});

describe("bükülmüş resim", () => {
  it("warp yoksa resim düz; warp varsa ızgarası bükümle taşınır", () => {
    const image = { ...createImageLayer("Resim", "data:,", 200, 100), id: "resim" };
    const flat = evaluate({ ...createDocument(), layers: [image] }, 0).layers[0];
    expect(flat?.kind === "image" && flat.mesh).toBeNull();
    const doc = mapMesh(warpDoc([image]), (p) => ({ x: p.x + 0.5 * p.y, y: p.y }));
    const layer = evaluate(doc, 0).layers.find((l) => l.id === "resim");
    if (layer?.kind !== "image" || !layer.mesh) throw new Error("ızgara yok");
    const { cols, rows, points } = layer.mesh;
    expect(cols).toBe(24);
    expect(rows).toBe(12);
    expect(points).toHaveLength(25 * 13);
    // Sağ alt köşe (200,100) eğmeyle (250,100) olur.
    expect(points.at(-1)?.x).toBeCloseTo(250, 9);
    expect(points.at(-1)?.y).toBeCloseTo(100, 9);
  });
});

describe("ızgara ayarları", () => {
  it("hücre sayısı değişince kurulum bükümü korunur, eski anahtarlar silinir", () => {
    let doc = mapMesh(warpDoc(), (p) => ({ x: p.x + 0.5 * p.y, y: p.y }));
    doc = moveMesh(doc, { m1_1: { x: 160, y: 100 } }, 10);
    doc = addAction(doc, { ...createAction("A", null, 10), id: "a" }).apply(doc);
    let view = actionView(doc, "a");
    view = setWarpPointPositions(view, "warp", new Map([["m2_2", { x: 1, y: 1 }]]), 5).apply(view);
    doc = commitActionView(doc, "a", view, "Bend").apply(doc);
    const before = pointAt(doc, 0, "burun");
    const command = resizeWarpMesh(doc, "warp", 6, 2);
    const next = command.apply(doc);
    const warp = findLayer(next, "warp") as WarpLayer;
    expect(warp.mesh).toMatchObject({ cols: 6, rows: 2 });
    expect(warp.mesh.points).toHaveLength(21);
    expect(next.animation.points["m1_1"]).toBeUndefined();
    expect(next.actions[0]?.animation.points["m2_2"]).toBeUndefined();
    // Eğme doğrusal olduğu için yeni ızgara da aynı bükümü verir.
    const after = pointAt(next, 0, "burun");
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(command.revert(next)).toEqual(doc);
  });

  it("ızgarayı içeriğe oturtur; noktaları dinlenme konumuna döndürür", () => {
    let doc = moveMesh(warpDoc(), { m1_1: { x: 130, y: 70 } });
    const fitted = (findLayer(fitWarpMesh(doc, "warp").apply(doc), "warp") as WarpLayer).mesh;
    expect(fitted.x).toBeCloseTo(93, 9);
    expect(fitted.cols).toBe(3);
    doc = resetWarpPoints(doc, "warp").apply(doc);
    expect((findLayer(doc, "warp") as WarpLayer).mesh.points[5]).toMatchObject({ x: 100, y: 100 });
    expect(pointAt(doc, 0, "burun")).toMatchObject({ x: 150, y: 150 });
  });
});
