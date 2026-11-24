import { describe, expect, it } from "vitest";
import {
  canNestSymbol,
  commitSymbolView,
  convertToSymbol,
  createDocument,
  createGroupLayer,
  createSymbolLayer,
  createVectorLayer,
  deleteSymbol,
  evaluate,
  findSymbol,
  insertSymbolInstance,
  layerLocalBounds,
  nestedSymbols,
  packageLayer,
  symbolDocument,
  symbolInstances,
  type KareDocument,
  type SymbolDefinition,
} from "../src";
import { shape } from "./fixtures";

// İç içe semboller (v2.4): bir sembol başka sembollerin örneklerini içerebilir; döngü olamaz.

/** Tekerlek sembolü W (x 0→90, 10 kare) ve içinde W örneği olan araba sembolü C. */
function car(): { doc: KareDocument; wheel: string; car: string; carInstance: string } {
  const wheelLayer = {
    ...createVectorLayer("Wheel"),
    id: "wheel",
    shapes: [
      shape(
        "s",
        [
          [0, 0],
          [20, 0],
          [20, 20],
        ],
        true,
      ),
    ],
  };
  const base = { ...createDocument(), meta: { ...createDocument().meta, duration: 10 } };
  const keys = [
    { frame: 0, value: 0, interpolation: "linear" as const },
    { frame: 9, value: 90, interpolation: "linear" as const },
  ];
  const body = {
    ...createVectorLayer("Body"),
    id: "body",
    shapes: [
      shape(
        "b",
        [
          [0, 0],
          [100, 0],
          [100, 40],
        ],
        true,
      ),
    ],
  };
  let doc: KareDocument = {
    ...base,
    layers: [{ ...createGroupLayer("Car", [body, wheelLayer]), id: "car" }],
    animation: { ...base.animation, layers: { wheel: { x: { keys } } } },
  };
  const w = convertToSymbol(doc, "wheel");
  doc = w.command.apply(doc);
  const c = convertToSymbol(doc, "car");
  doc = c.command.apply(doc);
  return { doc, wheel: w.symbolId, car: c.symbolId, carInstance: c.instanceId };
}

describe("iç içe semboller", () => {
  it("içteki sembol çizilir; kimlikler dış ve iç örnekle öneklenir; kendi karesinde oynar", () => {
    const { doc, wheel, carInstance } = car();
    const wheelInstance = symbolInstances(doc, wheel)[0]?.id ?? "";
    const id = `${carInstance}/${wheelInstance}/wheel`;
    const at = (frame: number) => evaluate(doc, frame).layers.find((l) => l.id === id);
    const layer = at(9);
    expect(layer?.kind).toBe("vector");
    expect(layer?.parentId).toBe(`${carInstance}/${wheelInstance}`);
    // Tekerlek x kanalı 9. karede 90.
    expect(layer?.matrix[4]).toBeCloseTo(90, 6);
    expect(at(0)?.matrix[4]).toBeCloseTo(0, 6);
  });

  it("döngü engeli: sembol kendini ya da kendini içereni içeremez", () => {
    const { doc, wheel, car: carId } = car();
    expect(nestedSymbols(doc, carId)).toEqual(new Set([wheel]));
    expect(canNestSymbol(doc, wheel, carId)).toBe(true);
    expect(canNestSymbol(doc, carId, wheel)).toBe(false);
    expect(canNestSymbol(doc, wheel, wheel)).toBe(false);
    expect(canNestSymbol(doc, carId, null)).toBe(true);
  });

  it("bozuk veride döngü varsa çizim ve sınır hesabı sonsuza gitmez", () => {
    const { doc, wheel, car: carId } = car();
    const wheelDef = findSymbol(doc, wheel) as SymbolDefinition;
    const carDef = findSymbol(doc, carId) as SymbolDefinition;
    const loop = createSymbolLayer(carDef, doc.symbols ?? []);
    const broken: KareDocument = {
      ...doc,
      symbols: (doc.symbols ?? []).map((d) =>
        d.id === wheel ? { ...wheelDef, layers: [...wheelDef.layers, loop] } : d,
      ),
    };
    expect(() => evaluate(broken, 3)).not.toThrow();
    expect(evaluate(broken, 3).layers.length).toBeLessThan(200);
    const instance = broken.layers[0];
    expect(instance && layerLocalBounds(instance, broken.symbols)).not.toBeNull();
  });

  it("örnek sayımı ve silme öteki sembollerin içini de kapsar", () => {
    const { doc, wheel, car: carId } = car();
    expect(symbolInstances(doc, wheel)).toHaveLength(1);
    const next = deleteSymbol(doc, wheel).apply(doc);
    expect(findSymbol(next, wheel)).toBeUndefined();
    const carDef = findSymbol(next, carId);
    const kinds = (carDef?.layers ?? []).flatMap((l) =>
      "children" in l ? l.children.map((c) => c.type) : [l.type],
    );
    expect(kinds).not.toContain("symbol");
  });

  it("sembolün görünümünde Convert to symbol yeni sembolü dokümana yazar (v2.7)", () => {
    const { doc, car: carId, wheel } = car();
    const carDef = findSymbol(doc, carId) as SymbolDefinition;
    const view = symbolDocument(doc, carDef);
    const bodyId = "body";
    const converted = convertToSymbol(view, bodyId);
    const next = commitSymbolView(
      doc,
      carId,
      converted.command.apply(view),
      "Convert to symbol",
    ).apply(doc);
    const body = findSymbol(next, converted.symbolId);
    expect(body?.layers.map((l) => l.id)).toEqual([bodyId]);
    // Gövde artık arabanın içinde bir örnek; tekerlek sembolü yerinde.
    expect(nestedSymbols(next, carId)).toEqual(new Set([wheel, converted.symbolId]));
    expect(symbolInstances(next, converted.symbolId).map((l) => l.id)).toEqual([
      converted.instanceId,
    ]);
    expect(next.layers).toBe(doc.layers);
    expect(next.symbols).toHaveLength(3);
  });

  it("ana dokümana örnek eklenir; kütüphane paketi içteki sembolü de götürür", () => {
    const { doc, wheel, car: carId, carInstance } = car();
    const inserted = insertSymbolInstance(doc, carId, null, 1);
    const two = inserted.command.apply(doc);
    expect(symbolInstances(two, carId)).toHaveLength(2);
    const pkg = packageLayer(two, carInstance);
    expect(new Set(pkg?.symbols?.map((s) => s.id))).toEqual(new Set([wheel, carId]));
  });
});
