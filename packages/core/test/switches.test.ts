import { describe, expect, it } from "vitest";
import {
  addDrawingAtFrame,
  addShape,
  copyLayer,
  createDocument,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  deleteLayer,
  evaluate,
  findLayer,
  onionSkin,
  parentSwitch,
  pasteLayer,
  setSwitchChild,
  type KareDocument,
  type SwitchLayer,
} from "../src";

/** Üç ağız şekli (a, e, o) içeren switch katmanı; dizide sonuncu (o) en üstte. */
function mouth(): KareDocument {
  const children = ["a", "e", "o"].map((id) => ({ ...createVectorLayer(id.toUpperCase()), id }));
  const layer = { ...createSwitchLayer("Ağız", children), id: "agiz" };
  return { ...createDocument(), layers: [layer] };
}

/** `frame` karesinde görünen alt katmanların kimlikleri. */
function visibleAt(doc: KareDocument, frame: number): string[] {
  return evaluate(doc, frame)
    .layers.filter((l) => l.visible && l.parentId === "agiz")
    .map((l) => l.id);
}

function switchOf(doc: KareDocument): SwitchLayer {
  const layer = findLayer(doc, "agiz");
  if (layer?.type !== "switch") throw new Error("switch yok");
  return layer;
}

describe("switch katmanı", () => {
  it("kanal yokken en üstteki alt katman, `current` varsa o görünür", () => {
    const doc = mouth();
    expect(visibleAt(doc, 5)).toEqual(["o"]);
    const d = setSwitchChild(doc, "agiz", "a", 0).apply(doc);
    expect(switchOf(d).current).toBe("a");
    expect(d.animation.switches).toEqual({});
    expect(visibleAt(d, 5)).toEqual(["a"]);
  });

  it("anahtarlar karışmaz: her anahtar bir sonrakine kadar geçerlidir", () => {
    let doc = mouth();
    doc = setSwitchChild(doc, "agiz", "e", 10).apply(doc);
    doc = setSwitchChild(doc, "agiz", "a", 20).apply(doc);
    // Kanal açılırken 0. kareye o ana kadar görünen (en üstteki) yazıldı.
    expect(doc.animation.switches["agiz"]?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "o"],
      [10, "e"],
      [20, "a"],
    ]);
    expect(visibleAt(doc, 9)).toEqual(["o"]);
    expect(visibleAt(doc, 10)).toEqual(["e"]);
    expect(visibleAt(doc, 19.5)).toEqual(["e"]);
    expect(visibleAt(doc, 30)).toEqual(["a"]);
  });

  it("alt katman silinirse kalanlardan en üstteki görünür, kanal temizlenir", () => {
    let doc = setSwitchChild(mouth(), "agiz", "e", 0).apply(mouth());
    doc = deleteLayer(doc, "e").apply(doc);
    expect(visibleAt(doc, 0)).toEqual(["o"]);
    const keyed = setSwitchChild(mouth(), "agiz", "a", 5).apply(mouth());
    expect(deleteLayer(keyed, "agiz").apply(keyed).animation.switches).toEqual({});
  });

  it("alt katmanın switch'i bulunur", () => {
    expect(parentSwitch(mouth(), "e")?.id).toBe("agiz");
    expect(parentSwitch(mouth(), "agiz")).toBeNull();
  });

  it("kopyalanınca kanal değerleri yeni alt katman kimliklerine taşınır", () => {
    const doc = setSwitchChild(mouth(), "agiz", "e", 10).apply(mouth());
    const clip = copyLayer(doc, "agiz");
    if (!clip) throw new Error("pano boş");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = command.apply(doc);
    const copy = findLayer(pasted, layerId);
    if (copy?.type !== "switch") throw new Error("kopya yok");
    const values = pasted.animation.switches[layerId]?.keys.map((k) => k.value) ?? [];
    const childIds = copy.children.map((c) => c.id);
    expect(values.every((v) => childIds.includes(v))).toBe(true);
  });
});

describe("kare kare çizim", () => {
  it("yeni çizim eklenir ve o kareden itibaren görünür; öncekiler yerinde kalır", () => {
    const doc = mouth();
    const { command, layerId } = addDrawingAtFrame(doc, "agiz", 12);
    const d = command.apply(doc);
    expect(switchOf(d).children.at(-1)?.id).toBe(layerId);
    expect(findLayer(d, layerId)?.name).toBe("Frame 12");
    expect(visibleAt(d, 11)).toEqual(["o"]);
    expect(visibleAt(d, 12)).toEqual([layerId]);
    expect(command.revert(d)).toEqual(doc);
  });

  it("kopyalayarak eklenen çizim görünen çizimin şekilleriyle başlar (yeni kimliklerle)", () => {
    let doc = mouth();
    doc = addShape(doc, "o", createShape([createPoint(0, 0, "p1"), createPoint(9, 9, "p2")])).apply(
      doc,
    );
    const { command, layerId } = addDrawingAtFrame(doc, "agiz", 3, { copyCurrent: true });
    const copy = findLayer(command.apply(doc), layerId);
    if (copy?.type !== "vector") throw new Error("çizim yok");
    const points = copy.shapes[0]?.contours[0]?.points ?? [];
    expect(points.map((p) => [p.x, p.y])).toEqual([
      [0, 0],
      [9, 9],
    ]);
    expect(points.some((p) => p.id === "p1")).toBe(false);
  });
});

describe("onion skin", () => {
  it("switch içindeki çizimde switch'in komşu karelerdeki çizimleri gelir", () => {
    let doc = mouth();
    doc = setSwitchChild(doc, "agiz", "a", 4).apply(doc);
    doc = setSwitchChild(doc, "agiz", "e", 6).apply(doc);
    const frames = onionSkin(doc, 5, "a", 2);
    // Uzaktan yakına: 3, 7, 4, 6.
    expect(frames.map((f) => f.offset)).toEqual([-2, 2, -1, 1]);
    const visible = (offset: number) =>
      frames
        .find((f) => f.offset === offset)
        ?.scene.layers.filter((l) => l.visible && l.kind === "vector")
        .map((l) => l.id);
    expect(visible(-2)).toEqual(["o"]);
    expect(visible(-1)).toEqual(["a"]);
    expect(visible(1)).toEqual(["e"]);
  });

  it("doküman sınırları dışındaki kareler atlanır; başka katmanlar sahnede yer almaz", () => {
    const doc = { ...mouth(), layers: [...mouth().layers, createVectorLayer("Diğer")] };
    const frames = onionSkin(doc, 0, "agiz", 2);
    expect(frames.map((f) => f.frame)).toEqual([2, 1]);
    expect(frames[0]?.scene.layers.map((l) => l.id)).toEqual(["agiz", "a", "e", "o"]);
    expect(onionSkin(doc, 0, "yok", 2)).toEqual([]);
  });
});
