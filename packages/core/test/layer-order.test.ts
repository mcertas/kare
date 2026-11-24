import { describe, expect, it } from "vitest";
import {
  applyOrder,
  childrenAt,
  convertToSymbol,
  copyLayer,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  deleteLayer,
  encodeOrder,
  evaluate,
  findLayer,
  layerChannelRefs,
  moveLayerAt,
  pasteLayer,
  setAnimatedOrder,
  setGroupMask,
  stepLayer,
  wrapInWarpLayer,
  type KareDocument,
  type Layer,
} from "../src";

// Canlandırılmış çizim sırası (v2.12).

/** Gövde (body), sağ kol (arm) ve kafa (head): alttan üste. */
function rig(animated = true): KareDocument {
  const body = { ...createVectorLayer("Body"), id: "body" };
  const arm = { ...createVectorLayer("Arm"), id: "arm" };
  const head = { ...createVectorLayer("Head"), id: "head" };
  const group = {
    ...createGroupLayer("Character", [arm, body, head]),
    id: "char",
    ...(animated ? { animatedOrder: true } : {}),
  };
  return { ...createDocument(), layers: [group] };
}

/** Sahnedeki alt katmanların sırası (alttan üste). */
const sceneOrder = (doc: KareDocument, frame: number) =>
  evaluate(doc, frame)
    .layers.filter((l) => l.parentId === "char")
    .map((l) => l.id);

const run = (
  doc: KareDocument,
  command: { apply: (d: KareDocument) => KareDocument } | null,
): KareDocument => {
  if (!command) throw new Error("no command");
  return command.apply(doc);
};

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

describe("çizim sırası değeri", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));

  it("değerdeki katmanlar o sırayla, geçmeyenler yerlerinde kalır", () => {
    expect(applyOrder(items, "c a").map((i) => i.id)).toEqual(["c", "b", "a", "d"]);
    expect(applyOrder(items, "d c b a").map((i) => i.id)).toEqual(["d", "c", "b", "a"]);
  });

  it("bilinmeyen ve yinelenen kimlikler yok sayılır; değişiklik yoksa aynı dizi döner", () => {
    expect(applyOrder(items, "x b a b").map((i) => i.id)).toEqual(["b", "a", "c", "d"]);
    expect(applyOrder(items, "a b c d")).toBe(items);
    expect(applyOrder(items, "")).toBe(items);
  });
});

describe("canlandırılmış çizim sırası", () => {
  it("0 dışındaki karede taşımak ağacı değiştirmez, sıra anahtarı yazar", () => {
    const base = rig();
    // 12. karede kol gövdenin önüne geçer.
    const command = moveLayerAt(base, "arm", "body", "above", 12);
    const next = run(base, command);
    expect((next.layers[0] as Layer & { children: Layer[] }).children.map((c) => c.id)).toEqual([
      "arm",
      "body",
      "head",
    ]);
    expect(next.animation.layerOrder?.["char"]?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "arm body head"],
      [12, "body arm head"],
    ]);
    expect(sceneOrder(next, 0)).toEqual(["arm", "body", "head"]);
    expect(sceneOrder(next, 11)).toEqual(["arm", "body", "head"]);
    expect(sceneOrder(next, 12)).toEqual(["body", "arm", "head"]);
    expect(sceneOrder(next, 40)).toEqual(["body", "arm", "head"]);
    expect(command.revert(next)).toEqual(base);
  });

  it("kanal yokken 0. karede taşımak asıl sırayı değiştirir; kanal varken 0. kareye anahtar", () => {
    const base = rig();
    const moved = run(base, moveLayerAt(base, "arm", "head", "above", 0));
    expect(moved.animation.layerOrder).toBeUndefined();
    expect(sceneOrder(moved, 0)).toEqual(["body", "head", "arm"]);

    const keyed = run(base, moveLayerAt(base, "arm", "body", "above", 12));
    const again = run(keyed, moveLayerAt(keyed, "head", "arm", "below", 0));
    expect(again.animation.layerOrder?.["char"]?.keys[0]?.value).toBe("head arm body");
    expect(sceneOrder(again, 0)).toEqual(["head", "arm", "body"]);
  });

  it("seçenek kapalıyken taşımak hep asıl sırayı değiştirir, anahtarlar uygulanmaz", () => {
    const plain = rig(false);
    const moved = run(plain, moveLayerAt(plain, "arm", "body", "above", 12));
    expect(moved.animation.layerOrder).toBeUndefined();
    expect(sceneOrder(moved, 0)).toEqual(["body", "arm", "head"]);

    const keyed = run(rig(), moveLayerAt(rig(), "arm", "body", "above", 12));
    const off = run(keyed, setAnimatedOrder(keyed, "char", false));
    expect(off.layers[0]).not.toHaveProperty("animatedOrder");
    expect(sceneOrder(off, 12)).toEqual(["arm", "body", "head"]);
    // Anahtarlar silinmez: yeniden açınca geri gelir.
    const on = run(off, setAnimatedOrder(off, "char", true));
    expect(sceneOrder(on, 12)).toEqual(["body", "arm", "head"]);
  });

  it("aksiyon düzenlerken (kare yok) ve başka kaba taşırken ağaç değişir", () => {
    const base = rig();
    const plain = run(base, moveLayerAt(base, "arm", "body", "above", null));
    expect(plain.animation.layerOrder).toBeUndefined();
    expect(sceneOrder(plain, 0)).toEqual(["body", "arm", "head"]);
  });

  it("bir üste / alta alma bulunulan karedeki sıraya göre", () => {
    const base = rig();
    const up = run(base, stepLayer(base, "arm", 1, 12));
    expect(sceneOrder(up, 12)).toEqual(["body", "arm", "head"]);
    const up2 = run(up, stepLayer(up, "arm", 1, 12));
    expect(sceneOrder(up2, 12)).toEqual(["body", "head", "arm"]);
    expect(stepLayer(up2, "arm", 1, 12)).toBeNull();
    expect(sceneOrder(up2, 0)).toEqual(["arm", "body", "head"]);
    expect(stepLayer(base, "char", 1, 0)).toBeNull();
  });

  it("tıklama en üstte görünen katmanı bulur", () => {
    const base = rig();
    const next = run(base, moveLayerAt(base, "arm", "head", "above", 5));
    const top = (frame: number) => {
      const scene = evaluate(next, frame);
      return [...scene.layers].reverse().find((l) => l.parentId === "char")?.id;
    };
    expect(top(0)).toBe("head");
    expect(top(5)).toBe("arm");
  });

  it("sonradan eklenen katman yerinde kalır, silinen katman anahtarları bozmaz", () => {
    const base = rig();
    const keyed = run(base, moveLayerAt(base, "arm", "head", "above", 5));
    const group = keyed.layers[0] as Layer & { children: Layer[] };
    const hat = { ...createVectorLayer("Hat"), id: "hat" };
    const added: KareDocument = {
      ...keyed,
      layers: [{ ...group, children: [...group.children, hat] } as Layer],
    };
    expect(sceneOrder(added, 5)).toEqual(["body", "head", "arm", "hat"]);
    const without = run(added, deleteLayer(added, "head"));
    expect(sceneOrder(without, 5)).toEqual(["body", "arm", "hat"]);
    // Kabı silmek kanalını da siler.
    const gone = run(keyed, deleteLayer(keyed, "char"));
    expect(gone.animation.layerOrder).toBeUndefined();
  });

  it("maskeli grupta maske katmanı en altta kalır", () => {
    const masked = run(rig(), setGroupMask(rig(), "char", { show: true }));
    const doc: KareDocument = {
      ...masked,
      animation: {
        ...masked.animation,
        layerOrder: {
          char: { keys: [{ frame: 0, value: "head body arm", interpolation: "linear" }] },
        },
      },
    };
    expect(sceneOrder(doc, 0)).toEqual(["arm", "head", "body"]);
  });

  it("kemik katmanında da çalışır; kanal zaman çizelgesi kanallarında görünür", () => {
    const a = { ...createVectorLayer("A"), id: "a" };
    const b = { ...createVectorLayer("B"), id: "b" };
    const bones = { ...createBoneLayer("Skeleton", [a, b]), id: "skel", animatedOrder: true };
    const doc: KareDocument = { ...createDocument(), layers: [bones] };
    const next = run(doc, moveLayerAt(doc, "a", "b", "above", 3));
    const order = (frame: number) =>
      evaluate(next, frame)
        .layers.filter((l) => l.parentId === "skel")
        .map((l) => l.id);
    expect(order(0)).toEqual(["a", "b"]);
    expect(order(3)).toEqual(["b", "a"]);
    const layer = must(findLayer(next, "skel"));
    expect(layerChannelRefs(next, layer)).toContainEqual({ kind: "order", layerId: "skel" });
    expect(childrenAt(layer, next.animation, 3).map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("kopyala-yapıştır sıra kanalını yeni kimliklere taşır", () => {
    const base = rig();
    const keyed = run(base, moveLayerAt(base, "arm", "head", "above", 5));
    const clip = must(copyLayer(keyed, "char"));
    const { command, layerId } = pasteLayer(keyed, clip, null, 1);
    const pasted = command.apply(keyed);
    const copy = findLayer(pasted, layerId) as Layer & { children: Layer[] };
    const [arm, body, head] = copy.children.map((c) => c.id);
    expect(pasted.animation.layerOrder?.[layerId]?.keys.at(-1)?.value).toBe(
      encodeOrder([must(body), must(head), must(arm)]),
    );
    const order = evaluate(pasted, 5)
      .layers.filter((l) => l.parentId === layerId)
      .map((l) => l.id);
    expect(order).toEqual([body, head, arm]);
  });

  it("warp ile sarılan ya da sembole çevrilen katman sıradaki yerini korur", () => {
    const base = rig();
    const keyed = run(base, moveLayerAt(base, "arm", "head", "above", 5));
    const wrapped = wrapInWarpLayer(keyed, "arm", "Arm warp");
    const afterWrap = wrapped.command.apply(keyed);
    expect(sceneOrder(afterWrap, 5).at(-1)).toBe(wrapped.layerId);

    const symbol = convertToSymbol(keyed, "arm");
    const afterSymbol = symbol.command.apply(keyed);
    expect(sceneOrder(afterSymbol, 5).at(-1)).toBe(symbol.instanceId);
  });
});
