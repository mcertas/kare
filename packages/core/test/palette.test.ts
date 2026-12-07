import { describe, expect, it } from "vitest";
import {
  addPaletteSet,
  addScene,
  addSwatch,
  createPoint,
  createShape,
  deletePaletteSet,
  deleteSwatch,
  renamePaletteSet,
  setActivePaletteSet,
  setShapeStyle,
  swatchColor,
  updateSwatch,
  type KareDocument,
  type Shape,
} from "../src";
import { docWithShapes } from "./fixtures";

// Renk paleti (v2.26): örnekler, takımlar ve bağlı şekiller.

const square = createShape(
  [createPoint(0, 0), createPoint(10, 0), createPoint(10, 10), createPoint(0, 10)],
  { fill: "#ff0000", stroke: "#000000" },
  true,
);

/** Belgedeki bütün vektör şekilleri (etkin sahne, diğer sahneler, semboller). */
function allShapes(doc: KareDocument): Shape[] {
  const fromLayers = (layers: KareDocument["layers"]): Shape[] =>
    layers.flatMap((l) =>
      l.type === "vector" ? [...l.shapes] : "children" in l ? fromLayers(l.children) : [],
    );
  return [
    ...fromLayers(doc.layers),
    ...(doc.scenes ?? []).flatMap((s) => (s.content ? fromLayers(s.content.layers) : [])),
    ...(doc.symbols ?? []).flatMap((s) => fromLayers(s.layers)),
  ];
}

function linkedDoc() {
  const { doc, layerId } = docWithShapes(square);
  let next = addSwatch(doc, "Skin", "#f0c8a0", "sw-skin").apply(doc);
  next = setShapeStyle(next, layerId, new Set([square.id]), {
    fill: "#f0c8a0",
    fillSwatch: "sw-skin",
  }).apply(next);
  return { doc: next, layerId };
}

describe("renk paleti", () => {
  it("ilk örnek varsayılan takımla başlar; örnek rengi etkin takımdan okunur", () => {
    const { doc } = docWithShapes(square);
    const next = addSwatch(doc, "Skin", "#f0c8a0", "sw-skin").apply(doc);
    expect(next.palette?.swatches).toEqual([{ id: "sw-skin", name: "Skin" }]);
    expect(next.palette?.sets).toHaveLength(1);
    expect(next.palette?.sets[0]?.name).toBe("Default");
    expect(swatchColor(next, "sw-skin")).toBe("#f0c8a0");
    expect(() => addSwatch(doc, "Bad", "red")).toThrow();
  });

  it("örneğin rengi değişince bağlı şekiller her sahnede değişir; geri alınır", () => {
    const { doc } = linkedDoc();
    // Yeni sahne etkin olur; şekil artık diğer sahnenin içeriğindedir.
    const withScene = addScene(doc).command.apply(doc);
    expect(allShapes(withScene)).toHaveLength(1);
    const command = updateSwatch(withScene, "sw-skin", { color: "#a06040" });
    const next = command.apply(withScene);
    expect(allShapes(next)[0]?.style.fill).toBe("#a06040");
    // Bağlı olmayan çizgi rengi değişmez.
    expect(allShapes(next)[0]?.style.stroke).toBe("#000000");
    expect(allShapes(command.revert(next))[0]?.style.fill).toBe("#f0c8a0");
  });

  it("takım değiştirmek bağlı renkleri o takımın renklerine çevirir", () => {
    const { doc } = linkedDoc();
    let next = addPaletteSet(doc, "Night", "pal-night").apply(doc);
    expect(next.palette?.active).toBe("pal-night");
    // Gece takımında ten rengi koyu; gündüz takımı değişmez.
    next = updateSwatch(next, "sw-skin", { color: "#503020" }).apply(next);
    expect(allShapes(next)[0]?.style.fill).toBe("#503020");
    const day = next.palette?.sets[0]?.id ?? "";
    next = setActivePaletteSet(next, day).apply(next);
    expect(allShapes(next)[0]?.style.fill).toBe("#f0c8a0");
    next = renamePaletteSet(next, "pal-night", "Moonlight").apply(next);
    expect(next.palette?.sets[1]?.name).toBe("Moonlight");
    // Etkin olmayan takımı silmek renkleri değiştirmez; son takım silinemez.
    next = deletePaletteSet(next, "pal-night").apply(next);
    expect(next.palette?.sets).toHaveLength(1);
    expect(() => deletePaletteSet(next, day)).toThrow();
  });

  it("örnek silinince şekil rengini korur, bağlantısı kalkar", () => {
    const { doc } = linkedDoc();
    const next = deleteSwatch(doc, "sw-skin").apply(doc);
    const shape = allShapes(next)[0];
    expect(shape?.style.fill).toBe("#f0c8a0");
    expect(shape?.style).not.toHaveProperty("fillSwatch");
    expect(next.palette?.swatches).toEqual([]);
    expect(next.palette?.sets[0]?.colors).toEqual({});
  });

  it("örneksiz renk vermek bağlantıyı kaldırır; anahtar karede de", () => {
    const { doc, layerId } = linkedDoc();
    const plain = setShapeStyle(doc, layerId, new Set([square.id]), { fill: "#00ff00" }).apply(doc);
    expect(allShapes(plain)[0]?.style).not.toHaveProperty("fillSwatch");
    const keyed = setShapeStyle(doc, layerId, new Set([square.id]), { fill: "#00ff00" }, 12).apply(
      doc,
    );
    expect(allShapes(keyed)[0]?.style).not.toHaveProperty("fillSwatch");
    // Bağlantısız şekil palet değişiminden etkilenmez.
    expect(
      allShapes(updateSwatch(plain, "sw-skin", { color: "#123456" }).apply(plain))[0]?.style.fill,
    ).toBe("#00ff00");
  });
});
