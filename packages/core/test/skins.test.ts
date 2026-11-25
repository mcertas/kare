import { describe, expect, it } from "vitest";
import {
  addSkin,
  addSwitchToSkins,
  copyLayer,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createSwitchLayer,
  createVectorLayer,
  deleteSkin,
  evaluate,
  findLayer,
  pasteLayer,
  removeSwitchFromSkins,
  renameSkin,
  setActiveSkin,
  setSkinChoice,
  setSwitchChild,
  skinnedLayers,
  skinOwnerFor,
  switchChildAt,
  withActiveSkin,
  wrapInWarpLayer,
  type Command,
  type KareDocument,
  type Layer,
  type SwitchLayer,
} from "../src";

// Kostümler (v2.12).

const vector = (id: string) => ({ ...createVectorLayer(id), id });

/** Kemik katmanı "hero": gömlek switch'i (blue, red) ve ağız switch'i (closed, open). */
function hero(): KareDocument {
  const shirt = {
    ...createSwitchLayer("Shirt", [vector("blue"), vector("red")]),
    id: "shirt",
    current: "blue",
  };
  const mouth = {
    ...createSwitchLayer("Mouth", [vector("closed"), vector("open")]),
    id: "mouth",
    current: "closed",
  };
  const rig = { ...createBoneLayer("Hero", [shirt, mouth]), id: "hero" };
  const doc = { ...createDocument(), layers: [rig] };
  // Ağız 10. karede açılır; gömleğin de anahtarı var (kostüm onu ezmeli).
  const keyed = run(doc, setSwitchChild(doc, "mouth", "open", 10));
  return run(keyed, setSwitchChild(keyed, "shirt", "red", 5));
}

function run(doc: KareDocument, command: Command): KareDocument {
  return command.apply(doc);
}

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

/** Sahnede görünen (yaprak) katmanlar. */
const shown = (doc: KareDocument, frame: number) =>
  evaluate(doc, frame)
    .layers.filter((l) => l.visible && l.kind === "vector")
    .map((l) => l.id);

const switchLayer = (doc: KareDocument, id: string) => findLayer(doc, id) as SwitchLayer;

/** Hero'ya iki kostüm: Blue (mavi gömlek) ve Red (kırmızı gömlek); Red etkin. */
function dressed(): { doc: KareDocument; blue: string; red: string } {
  let doc = hero();
  const first = addSkin(doc, "hero", 0, "Blue");
  doc = run(doc, first.command);
  const second = addSkin(doc, "hero", 0, "Red");
  doc = run(doc, second.command);
  doc = run(doc, setSkinChoice(doc, "hero", second.skinId, "shirt", "red"));
  return { doc, blue: first.skinId, red: second.skinId };
}

describe("kostümler", () => {
  it("ilk kostüm içerideki bütün switch'lerin o an görünen çizimini alır ve etkin olur", () => {
    const doc = hero();
    const { command, skinId } = addSkin(doc, "hero", 0);
    const next = run(doc, command);
    const layer = findLayer(next, "hero");
    expect(layer?.type === "bone" && layer.activeSkin).toBe(skinId);
    expect(layer?.type === "bone" && layer.skins?.[0]).toMatchObject({
      name: "Skin 1",
      choices: { shirt: "blue", mouth: "closed" },
    });
    expect(command.revert(next)).toEqual(doc);
  });

  it("etkin kostüm switch'in anahtarlarını ezer; kostümün seçmediği switch anahtarlarını izler", () => {
    const dressedHero = dressed();
    let doc = dressedHero.doc;
    const red = dressedHero.red;
    // Ağzı kostümlerden çıkar: dudak senkronu gibi anahtarlarla oynasın.
    doc = run(doc, removeSwitchFromSkins(doc, "hero", "mouth"));
    expect(shown(doc, 0)).toEqual(["red", "closed"]);
    expect(shown(doc, 12)).toEqual(["red", "open"]);
    const blue = run(doc, setActiveSkin(doc, "hero", must(skinnedLayers(doc)[0]?.skins?.[0]?.id)));
    // Gömleğin 5. karedeki "red" anahtarı kostüm etkinken uygulanmaz.
    expect(shown(blue, 12)).toEqual(["blue", "open"]);
    // Kostüm yokken switch yine kendi anahtarlarıyla.
    const none = run(doc, setActiveSkin(doc, "hero", null));
    expect(shown(none, 0)).toEqual(["blue", "closed"]);
    expect(shown(none, 12)).toEqual(["red", "open"]);
    expect(red).toBeTruthy();
  });

  it("switchChildAt ve skinOwnerFor kostümü bilir", () => {
    const { doc, red } = dressed();
    expect(switchChildAt(doc, switchLayer(doc, "shirt"), 0)).toBe("red");
    expect(skinOwnerFor(doc, "shirt")).toMatchObject({ skin: { id: red }, childId: "red" });
    const none = run(doc, setActiveSkin(doc, "hero", null));
    expect(skinOwnerFor(none, "shirt")).toBeUndefined();
  });

  it("sonraki kostümler yalnızca kostümlü switch'leri alır; switch sonradan eklenebilir", () => {
    let doc = hero();
    doc = run(doc, addSkin(doc, "hero", 0).command);
    doc = run(doc, removeSwitchFromSkins(doc, "hero", "mouth"));
    const second = addSkin(doc, "hero", 12);
    doc = run(doc, second.command);
    const skins = () => must(skinnedLayers(doc)[0]?.skins);
    expect(skins()[1]?.choices).toEqual({ shirt: "blue" });
    doc = run(doc, addSwitchToSkins(doc, "hero", "mouth", "open"));
    expect(skins().map((s) => s.choices["mouth"])).toEqual(["open", "open"]);
  });

  it("silme, yeniden adlandırma; etkin kostüm silinince kostüm kalmaz", () => {
    const dressedHero = dressed();
    let doc = dressedHero.doc;
    const { blue, red } = dressedHero;
    doc = run(doc, renameSkin(doc, "hero", blue, "Casual"));
    expect(skinnedLayers(doc)[0]?.skins?.[0]?.name).toBe("Casual");
    doc = run(doc, deleteSkin(doc, "hero", red));
    const layer = findLayer(doc, "hero");
    expect(layer).not.toHaveProperty("activeSkin");
    expect(shown(doc, 0)).toEqual(["blue", "closed"]);
    doc = run(doc, deleteSkin(doc, "hero", blue));
    expect(findLayer(doc, "hero")).not.toHaveProperty("skins");
  });

  it("içteki katmanın kostümü dıştakini ezer", () => {
    const { doc } = dressed();
    const outer = {
      ...createGroupLayer("Scene", [must(findLayer(doc, "hero"))]),
      id: "scene",
      skins: [{ id: "s", name: "Night", choices: { shirt: "blue" } }],
      activeSkin: "s",
    };
    const nested: KareDocument = { ...doc, layers: [outer] };
    expect(shown(nested, 0)[0]).toBe("red");
    const innerOff = run(nested, setActiveSkin(nested, "hero", null));
    expect(shown(innerOff, 0)[0]).toBe("blue");
  });

  it("silinmiş alt katmanı seçen kostüm yok sayılır", () => {
    const { doc, red } = dressed();
    const broken = run(doc, setSkinChoice(doc, "hero", red, "shirt", "gone"));
    expect(shown(broken, 0)[0]).toBe("blue");
  });

  it("kopyala-yapıştır kostümleri yeni kimliklere taşır, etkin kostüm korunur", () => {
    const { doc } = dressed();
    const clip = must(copyLayer(doc, "hero"));
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = command.apply(doc);
    const copy = findLayer(pasted, layerId) as Layer & { children: Layer[] };
    const shirt = must(copy.children[0]) as SwitchLayer;
    const visible = evaluate(pasted, 0).layers.filter((l) => l.visible && l.parentId === shirt.id);
    expect(visible.map((l) => l.id)).toEqual([shirt.children[1]?.id]);
  });

  it("warp ile sarılan çizim kostümde yerini korur", () => {
    const { doc } = dressed();
    const { command, layerId } = wrapInWarpLayer(doc, "red", "Red warp");
    const next = command.apply(doc);
    expect(switchChildAt(next, switchLayer(next, "shirt"), 0)).toBe(layerId);
  });

  it("withActiveSkin dışa aktarma için kopya verir", () => {
    const { doc, blue } = dressed();
    const other = withActiveSkin(doc, "hero", blue);
    expect(shown(other, 0)[0]).toBe("blue");
    expect(shown(doc, 0)[0]).toBe("red");
    expect(withActiveSkin(doc, "missing", blue)).toBe(doc);
  });
});

describe("kostüm ve kare kare çizim (v2.14.1)", () => {
  it("kostümün yönettiği switch'e yeni çizim kostüme yazılır ve görünür", async () => {
    const { addDrawingAtFrame } = await import("../src");
    const { doc } = dressed();
    const { command, layerId } = addDrawingAtFrame(doc, "shirt", 12);
    const next = command.apply(doc);
    expect(switchChildAt(next, switchLayer(next, "shirt"), 12)).toBe(layerId);
    // Anahtar yazılmaz: kostüm bütün animasyonda aynıdır.
    expect(next.animation.switches["shirt"]).toEqual(doc.animation.switches["shirt"]);
    expect(command.revert(next)).toEqual(doc);
  });

  it("Duplicate kostümün gösterdiği çizimi kopyalar", async () => {
    const { addDrawingAtFrame, mapLayer } = await import("../src");
    const { doc: base } = dressed();
    // Kırmızı çizimi ayırt etmek için yerini değiştir.
    const doc: KareDocument = {
      ...base,
      layers: mapLayer(base.layers, "red", (l) => ({ ...l, transform: { ...l.transform, x: 77 } })),
    };
    const { command, layerId } = addDrawingAtFrame(doc, "shirt", 0, { copyCurrent: true });
    const next = command.apply(doc);
    expect(findLayer(next, layerId)?.transform.x).toBe(77);
  });
});
