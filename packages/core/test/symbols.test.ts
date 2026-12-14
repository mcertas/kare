import { describe, expect, it } from "vitest";
import {
  commitSymbolView,
  convertToSymbol,
  convertToSymbolIssues,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  deleteSymbol,
  evaluate,
  findSymbol,
  insertSymbolInstance,
  renameSymbol,
  setSymbolLoop,
  symbolDocument,
  symbolFrame,
  symbolInstances,
  type KareDocument,
} from "../src";
import { shape } from "./fixtures";

/** Kare şekilli bir vektör katmanı ("wheel"); x kanalı 0. karede 0, 9. karede 90. */
function docWithWheel(): KareDocument {
  const wheel = {
    ...createVectorLayer("Wheel"),
    id: "wheel",
    shapes: [
      shape(
        "s",
        [
          [0, 0],
          [20, 0],
          [20, 20],
          [0, 20],
        ],
        true,
        { fill: "#ff0000" },
      ),
    ],
  };
  const base = { ...createDocument(), meta: { ...createDocument().meta, duration: 10 } };
  const doc = { ...base, layers: [wheel] };
  const keys = [
    { frame: 0, value: 0, interpolation: "linear" },
    { frame: 9, value: 90, interpolation: "linear" },
  ];
  return { ...doc, animation: { ...doc.animation, layers: { wheel: { x: { keys } } } } };
}

const vectorAt = (doc: KareDocument, frame: number) =>
  evaluate(doc, frame).layers.filter((l) => l.kind === "vector");

describe("bağlı semboller (v2.0)", () => {
  it("katmanı sembole çevirir: katman ve kanalları sembole taşınır, yerine örnek gelir", () => {
    const doc = docWithWheel();
    const { command, symbolId, instanceId } = convertToSymbol(doc, "wheel");
    const next = command.apply(doc);
    const def = findSymbol(next, symbolId);
    expect(def?.name).toBe("Wheel");
    expect(def?.duration).toBe(10);
    expect(def?.layers.map((l) => l.id)).toEqual(["wheel"]);
    expect(def?.animation.layers["wheel"]?.x).toBeDefined();
    expect(next.animation.layers["wheel"]).toBeUndefined();
    expect(next.layers.map((l) => l.id)).toEqual([instanceId]);
    // Pivot içeriğin ortasında.
    expect(next.layers[0]?.transform).toMatchObject({ pivotX: 10, pivotY: 10 });
    // Görünüm aynı kalır.
    for (const frame of [0, 5, 9]) {
      const before = vectorAt(doc, frame)[0];
      const after = vectorAt(next, frame)[0];
      expect(after?.matrix).toEqual(before?.matrix);
    }
    expect(command.revert(next)).toEqual(doc);
  });

  it("örnekler sembolü paylaşır; içerik kimlikleri örnekle öneklenir", () => {
    const doc = docWithWheel();
    const { command, symbolId, instanceId } = convertToSymbol(doc, "wheel");
    const one = command.apply(doc);
    const added = insertSymbolInstance(one, symbolId, null, 1);
    const two = added.command.apply(one);
    expect(symbolInstances(two, symbolId)).toHaveLength(2);
    const ids = vectorAt(two, 0).map((l) => [l.id, l.parentId]);
    expect(ids).toEqual([
      [`${instanceId}/wheel`, instanceId],
      [`${added.layerId}/wheel`, added.layerId],
    ]);
    // Sembolü düzenlemek iki örneği de değiştirir.
    const def = findSymbol(two, symbolId);
    if (!def) throw new Error("sembol yok");
    const view = symbolDocument(two, def);
    const edited = { ...view, layers: view.layers.map((l) => ({ ...l, opacity: 0.5 })) };
    const after = commitSymbolView(two, symbolId, edited, "Change opacity").apply(two);
    expect(vectorAt(after, 0).map((l) => l.opacity)).toEqual([0.5, 0.5]);
  });

  it("örneğin zamanı: kaydırma ve hız; döngü ya da son karede durma", () => {
    // Sembolün kareleri 1..süre; 0 ve öncesi kurulum karesi (v2.27).
    expect(symbolFrame(12, 10, true)).toBe(2);
    expect(symbolFrame(10, 10, true)).toBe(10);
    expect(symbolFrame(11, 10, true)).toBe(1);
    expect(symbolFrame(-1, 10, true)).toBe(0);
    expect(symbolFrame(12, 10, false)).toBe(10);
    const doc = docWithWheel();
    const { command, instanceId } = convertToSymbol(doc, "wheel");
    const next = command.apply(doc);
    const x = (d: KareDocument, frame: number) => vectorAt(d, frame)[0]?.matrix[4];
    // Sembol 1..10 döner: 10. karede son kare (90), 11. karede yeniden 1. kare (10).
    expect(x(next, 19)).toBeCloseTo(90);
    expect(x(next, 10)).toBeCloseTo(90);
    expect(x(next, 11)).toBeCloseTo(10);
    const once = setSymbolLoop(next, instanceId, false).apply(next);
    expect(x(once, 15)).toBeCloseTo(90);
    expect(setSymbolLoop(once, instanceId, true).apply(once).layers[0]).not.toHaveProperty("loop");
  });

  it("silmek bütün örnekleri kaldırır; yeniden adlandırma", () => {
    const doc = docWithWheel();
    const { command, symbolId } = convertToSymbol(doc, "wheel");
    const next = command.apply(doc);
    expect(findSymbol(renameSymbol(next, symbolId, "Tyre").apply(next), symbolId)?.name).toBe(
      "Tyre",
    );
    const gone = deleteSymbol(next, symbolId).apply(next);
    expect(gone.layers).toHaveLength(0);
    expect(gone.symbols).toEqual([]);
  });

  it("kemik katmanının içindeki katman sembol olamaz; sembol içeren katman olabilir (v2.4)", () => {
    const inner = { ...createVectorLayer("Arm"), id: "arm" };
    const rig = { ...createBoneLayer("Rig", [inner]), id: "rig" };
    const doc = { ...createDocument(), layers: [rig] };
    expect(convertToSymbolIssues(doc, "arm").blocking).toHaveLength(1);
    expect(() => convertToSymbol(doc, "arm")).toThrow();
    // Grubun içindeki katman olabilir.
    const group = { ...createGroupLayer("G"), id: "g", children: [inner] };
    const ok = { ...createDocument(), layers: [group] };
    expect(convertToSymbolIssues(ok, "arm").blocking).toEqual([]);
    const { command, symbolId } = convertToSymbol(ok, "arm");
    const withSymbol = command.apply(ok);
    const instance = symbolInstances(withSymbol, symbolId)[0];
    const wrapped = { ...createGroupLayer("W"), id: "w", children: [instance as never] };
    const nested = { ...withSymbol, layers: [...withSymbol.layers, wrapped] };
    expect(convertToSymbolIssues(nested, "w").blocking).toEqual([]);
  });
});
