import { describe, expect, it } from "vitest";
import {
  convertToSymbol,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  deleteBone,
  deleteLayer,
  evaluate,
  findLayer,
  layerChannelRefs,
  layerVisibleAt,
  pasteLayer,
  pointOwner,
  setBoneVisibility,
  setLayerTiming,
  setLayerVisibility,
  type Command,
  type KareDocument,
  type ResolvedVectorLayer,
} from "../src";
import { shape } from "./fixtures";

// Anahtarlanabilir görünürlük (v2.23).

const run = (doc: KareDocument, command: Command): KareDocument => command.apply(doc);

function twoLayers(): KareDocument {
  const a = { ...createVectorLayer("A"), id: "a" };
  const b = { ...createVectorLayer("B"), id: "b" };
  return { ...createDocument(), layers: [a, b] };
}

const shown = (doc: KareDocument, frame: number, id: string) =>
  evaluate(doc, frame).layers.find((l) => l.id === id)?.visible;

describe("katman görünürlüğü", () => {
  it("0. karede (kanal yokken) kayıtlı görünürlüğü değiştirir", () => {
    const doc = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, 0));
    expect(findLayer(doc, "a")?.visible).toBe(false);
    expect(doc.animation.visibility).toBeUndefined();
    expect([0, 10].map((f) => shown(doc, f, "a"))).toEqual([false, false]);
  });

  it("başka karede o kareden itibaren geçerli bir anahtar yazar (değerler karışmaz)", () => {
    const doc = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, 10));
    expect(findLayer(doc, "a")?.visible).toBe(true);
    expect(doc.animation.visibility?.a?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "visible"],
      [10, "hidden"],
    ]);
    expect([0, 5, 9, 10, 30].map((f) => shown(doc, f, "a"))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    // Yeniden gösterme ikinci bir anahtar.
    const back = run(doc, setLayerVisibility(doc, "a", true, 20));
    expect([10, 19, 20].map((f) => shown(back, f, "a"))).toEqual([false, false, true]);
    expect(layerVisibleAt(back, "a", 15)).toBe(false);
    expect(layerVisibleAt(back, "a", 25)).toBe(true);
    expect(layerChannelRefs(back, findLayer(back, "a") ?? createVectorLayer("x"))).toContainEqual({
      kind: "visibility",
      id: "a",
    });
  });

  it("kanal varken 0. karede anahtar yazar; geri alınca eski hal döner", () => {
    const doc = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, 10));
    const command = setLayerVisibility(doc, "a", false, 0);
    const next = run(doc, command);
    expect(next.animation.visibility?.a?.keys[0]?.value).toBe("hidden");
    expect(findLayer(next, "a")?.visible).toBe(true);
    expect(command.revert(next)).toEqual(doc);
  });

  it("kayıtlı olarak gizli katmana anahtar yazılınca öteki karelerde gizli kalır", () => {
    const hidden = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, 0));
    const doc = run(hidden, setLayerVisibility(hidden, "a", true, 10));
    expect(findLayer(doc, "a")?.visible).toBe(true);
    expect([0, 9, 10].map((f) => shown(doc, f, "a"))).toEqual([false, false, true]);
  });

  it("aksiyon düzenlenirken (kare yok) yalnızca kayıtlı görünürlük değişir", () => {
    const doc = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, null));
    expect(findLayer(doc, "a")?.visible).toBe(false);
    expect(doc.animation.visibility).toBeUndefined();
  });

  it("gizli grup alt katmanlarını da gizler; katman zamanı anahtarın yerini kaydırır", () => {
    const child = { ...createVectorLayer("C"), id: "c" };
    const group = { ...createGroupLayer("G", [child]), id: "g" };
    let doc: KareDocument = { ...createDocument(), layers: [group] };
    doc = run(doc, setLayerTiming(doc, "g", { offset: 5, speed: 1 }));
    doc = run(doc, setLayerVisibility(doc, "g", false, 15));
    // Grubun kendi zamanında 10. kare.
    expect(doc.animation.visibility?.g?.keys.at(-1)?.frame).toBe(10);
    expect([14, 15].map((f) => shown(doc, f, "c"))).toEqual([true, false]);
  });

  it("silinen katmanın kanalı da silinir; kopya kanalı yeni kimlikle taşır", () => {
    const doc = run(twoLayers(), setLayerVisibility(twoLayers(), "a", false, 10));
    expect(run(doc, deleteLayer(doc, "a")).animation.visibility).toBeUndefined();
    const clip = copyLayer(doc, "a");
    if (!clip) throw new Error("no clip");
    const pasted = pasteLayer(doc, clip, null, 2);
    const next = run(doc, pasted.command);
    expect(next.animation.visibility?.[pasted.layerId]?.keys).toHaveLength(2);
    expect(shown(next, 12, pasted.layerId)).toBe(false);
  });
});

/** Kemik katmanı: kol kemiği ve el kemiği; kol şekli kola, el şekli ele bağlı. */
function rig(): KareDocument {
  const arm = createBone({ name: "Arm" }, "arm");
  const hand = createBone({ name: "Hand", parentId: "arm", x: 100 }, "hand");
  const armShape = shape("armShape", [
    [0, 0],
    [100, 0],
  ]);
  const handShape = shape("handShape", [
    [100, 0],
    [120, 0],
  ]);
  const mixed = shape("mixed", [
    [90, 0],
    [110, 0],
  ]);
  const drawing = {
    ...createVectorLayer("Drawing"),
    id: "drawing",
    shapes: [armShape, handShape, mixed],
  };
  const glove = { ...createVectorLayer("Glove"), id: "glove" };
  const skeleton = {
    ...createBoneLayer("Skeleton", [drawing, glove]),
    id: "skel",
    bones: [arm, hand],
    layerBindings: { glove: "hand" },
    pointBindings: {
      "armShape.p0": "arm",
      "armShape.p1": "arm",
      "handShape.p0": "hand",
      "mixed.p0": "arm",
    },
    pointWeights: { "handShape.p1": { arm: 0.2, hand: 0.8 }, "mixed.p1": { hand: 1 } },
  };
  return { ...createDocument(), layers: [skeleton] };
}

const shapeIds = (doc: KareDocument, frame: number) => {
  const layer = evaluate(doc, frame).layers.find((l) => l.id === "drawing") as ResolvedVectorLayer;
  return layer.shapes.map((s) => s.id);
};

describe("kemik görünürlüğü", () => {
  it("noktayı taşıyan kemik: katı bağ, yoksa en büyük ağırlık", () => {
    const owners = { pointBindings: { p: "a" }, pointWeights: { q: { a: 0.3, b: 0.7 } } };
    expect([pointOwner(owners, "p"), pointOwner(owners, "q"), pointOwner(owners, "r")]).toEqual([
      "a",
      "b",
      null,
    ]);
  });

  it("gizli kemik ona bağlı katmanı ve bütün noktaları ona bağlı şekilleri gizler", () => {
    const doc = run(rig(), setBoneVisibility(rig(), "skel", "hand", false, 10));
    expect(shapeIds(doc, 5)).toEqual(["armShape", "handShape", "mixed"]);
    // Karışık bağlı şekil (bir noktası kolda) görünür kalır.
    expect(shapeIds(doc, 10)).toEqual(["armShape", "mixed"]);
    expect([5, 10].map((f) => shown(doc, f, "glove"))).toEqual([true, false]);
    expect(shown(doc, 10, "drawing")).toBe(true);
  });

  it("0. karede de anahtar yazar; yalnızca görünür kalan kanal silinir", () => {
    const doc = run(rig(), setBoneVisibility(rig(), "skel", "hand", false, 0));
    expect(doc.animation.visibility?.hand?.keys).toEqual([
      { frame: 0, value: "hidden", interpolation: "step" },
    ]);
    expect(shown(doc, 0, "glove")).toBe(false);
    const back = run(doc, setBoneVisibility(doc, "skel", "hand", true, 0));
    expect(back.animation.visibility).toBeUndefined();
  });

  it("silinen kemiğin ve sembole çevrilen iskeletin kanalları taşınır", () => {
    const doc = run(rig(), setBoneVisibility(rig(), "skel", "hand", false, 10));
    expect(run(doc, deleteBone(doc, "skel", "hand")).animation.visibility).toBeUndefined();
    const converted = convertToSymbol(doc, "skel");
    const next = run(doc, converted.command);
    expect(next.animation.visibility).toBeUndefined();
    expect(next.symbols?.[0]?.animation.visibility?.hand?.keys).toHaveLength(2);
  });
});
