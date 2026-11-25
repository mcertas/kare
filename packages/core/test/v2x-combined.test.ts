import { describe, expect, it } from "vitest";
import {
  addSkin,
  convertToSymbol,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createSwitchLayer,
  createVectorLayer,
  evaluate,
  moveLayerAt,
  pasteLayer,
  setLayerValues,
  setSkinChoice,
  type BoneLayer,
  type Command,
  type KareDocument,
} from "../src";

// v2.11–v2.14 özellikleri bir arada (v2.14.1 gözden geçirme): kostüm, katman sırası ve fizik
// aynı karakterde; kopyalama ve sembole çevirme sonrasında da aynı sonuç.

const run = (doc: KareDocument, command: Command) => command.apply(doc);

function character(): KareDocument {
  const shirt = {
    ...createSwitchLayer("Shirt", [
      { ...createVectorLayer("Blue"), id: "blue" },
      { ...createVectorLayer("Red"), id: "red" },
    ]),
    id: "shirt",
    current: "blue",
  };
  const arm = { ...createVectorLayer("Arm"), id: "arm" };
  const body = { ...createBone({ length: 100 }), id: "body" };
  const tail = {
    ...createBone({ parentId: "body", x: 100, length: 80 }),
    id: "tail",
    physics: { stiffness: 0.2, damping: 0.2, gravity: 0.3 },
  };
  const hero: BoneLayer = {
    ...createBoneLayer("Hero", [arm, shirt]),
    id: "hero",
    bones: [body, tail],
    animatedOrder: true,
  };
  let doc: KareDocument = { ...createDocument({ duration: 40 }), layers: [hero] };
  doc = run(doc, setLayerValues(doc, "hero", { y: 200 }, 10, "Move", "linear"));
  // 20. karede kol gömleğin önüne geçer.
  doc = run(doc, moveLayerAt(doc, "arm", "shirt", "above", 20));
  // İki kostüm; ikincisi kırmızı gömlek.
  const first = addSkin(doc, "hero", 0, "Blue");
  doc = run(doc, first.command);
  const second = addSkin(doc, "hero", 0, "Red");
  doc = run(doc, second.command);
  return run(doc, setSkinChoice(doc, "hero", second.skinId, "shirt", "red"));
}

/** Karakterin bir karedeki özeti: sıra, görünen çizimler ve kuyruğun açısı. */
function summary(doc: KareDocument, frame: number, heroId: string, prefix = "") {
  const scene = evaluate(doc, frame);
  const hero = scene.layers.find((l) => l.id === heroId);
  const order = scene.layers.filter((l) => l.parentId === heroId).map((l) => l.id);
  const switchId = scene.layers.find((l) => l.parentId === heroId && l.kind === "switch")?.id;
  const shown = scene.layers
    .filter((l) => l.visible && l.kind === "vector" && l.parentId === switchId)
    .map((l) => l.id.slice(prefix.length));
  const tail = hero?.kind === "bone" ? hero.bones.find((b) => b.parentId !== null) : undefined;
  return { order: order.length, first: order[0], shown, tail: tail?.values.angle ?? NaN };
}

describe("v2.11–v2.14 bir arada", () => {
  it("kostüm, katman sırası ve fizik birlikte çalışır", () => {
    const doc = character();
    const early = summary(doc, 5, "hero");
    const late = summary(doc, 25, "hero");
    expect(early.first).toBe("arm");
    expect(late.first).toBe("shirt");
    expect(early.shown).toEqual(["red"]);
    expect(late.shown).toEqual(["red"]);
    // Fizik kuyruğu hareket ederken saptırır; aynı kare hep aynı.
    expect(Math.abs(early.tail)).toBeGreaterThan(0.5);
    expect(summary(doc, 5, "hero").tail).toBeCloseTo(early.tail, 9);
  });

  it("kopyası aynı davranır", () => {
    const doc = character();
    const clip = copyLayer(doc, "hero");
    if (!clip) throw new Error("clip");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = command.apply(doc);
    for (const frame of [5, 25]) {
      const a = summary(pasted, frame, "hero");
      const b = summary(pasted, frame, layerId);
      expect(b.order).toBe(a.order);
      expect(b.shown.length).toBe(1);
      expect(b.tail).toBeCloseTo(a.tail, 6);
    }
  });

  it("sembole çevrilince de aynı görünür", () => {
    const doc = character();
    const { command, instanceId } = convertToSymbol(doc, "hero");
    const symbol = command.apply(doc);
    const shownAt = (frame: number) =>
      evaluate(symbol, frame)
        .layers.filter((l) => l.visible && l.kind === "vector")
        .map((l) => l.id.split("/").at(-1));
    expect(shownAt(5)).toEqual(
      evaluate(doc, 5)
        .layers.filter((l) => l.visible && l.kind === "vector")
        .map((l) => l.id),
    );
    expect(instanceId).toBeTruthy();
  });
});
