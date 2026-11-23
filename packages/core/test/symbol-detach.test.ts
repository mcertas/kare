import { describe, expect, it } from "vitest";
import {
  convertToSymbol,
  createDocument,
  createVectorLayer,
  detachSymbol,
  evaluate,
  findLayer,
  findSymbol,
  insertSymbolInstance,
  setLayerValues,
  symbolInstances,
  type GroupLayer,
  type KareDocument,
} from "../src";
import { shape } from "./fixtures";

// Örneği sembolden ayırma (v2.4): örneğin yerine sembolün katmanlarının yeni kimlikli kopyası.

/** "Wheel" sembolü (x 0→90, 10 kare) ve iki örneği; birinci örnek 5. karede 100'e taşınmış. */
function twoWheels(): { doc: KareDocument; symbolId: string; first: string; second: string } {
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
  let doc: KareDocument = {
    ...base,
    layers: [wheel],
    animation: { ...base.animation, layers: { wheel: { x: { keys } } } },
  };
  const converted = convertToSymbol(doc, "wheel");
  doc = converted.command.apply(doc);
  const inserted = insertSymbolInstance(doc, converted.symbolId, null, 1);
  doc = inserted.command.apply(doc);
  doc = setLayerValues(doc, converted.instanceId, { y: 100 }, 5, "Move").apply(doc);
  return {
    doc,
    symbolId: converted.symbolId,
    first: converted.instanceId,
    second: inserted.layerId,
  };
}

const pointsAt = (doc: KareDocument, frame: number, id: string) => {
  const layer = evaluate(doc, frame).layers.find((l) => l.kind === "vector" && l.id.endsWith(id));
  if (layer?.kind !== "vector") return null;
  return { matrix: layer.matrix };
};

describe("sembolü ayırma (detach)", () => {
  it("örnek, aynı kimlikli bir gruba dönüşür; içinde sembolün yeni kimlikli kopyası", () => {
    const { doc, symbolId, first } = twoWheels();
    const { command, warnings } = detachSymbol(doc, first);
    const next = command.apply(doc);
    const group = findLayer(next, first) as GroupLayer;
    expect(group.type).toBe("group");
    expect(group.name).toBe("Wheel");
    expect(group.children).toHaveLength(1);
    const child = group.children[0];
    expect(child?.id).not.toBe("wheel");
    expect(child?.name).toBe("Wheel");
    // Sembolün kanalları kopyalandı; örneğin kendi anahtarları grupta kaldı.
    expect(next.animation.layers[child?.id ?? ""]?.x?.keys).toHaveLength(2);
    expect(next.animation.layers[first]?.y).toBeDefined();
    // Sembol ve öteki örnek değişmedi.
    expect(findSymbol(next, symbolId)).toEqual(findSymbol(doc, symbolId));
    expect(symbolInstances(next, symbolId)).toHaveLength(1);
    expect(warnings).toEqual([]);
  });

  it("ayrılan kopya her karede örnekle aynı görünür", () => {
    const { doc, first } = twoWheels();
    const next = detachSymbol(doc, first).command.apply(doc);
    for (const frame of [0, 3, 5, 9]) {
      const before = pointsAt(doc, frame, `${first}/wheel`);
      const group = findLayer(next, first) as GroupLayer;
      const after = pointsAt(next, frame, group.children[0]?.id ?? "");
      expect(after?.matrix).toEqual(before?.matrix);
    }
  });

  it("tek geri alma adımı; döngülü kısa sembolde uyarı", () => {
    const { doc, first } = twoWheels();
    const long = { ...doc, meta: { ...doc.meta, duration: 40 } };
    const { command, warnings } = detachSymbol(long, first);
    expect(command.revert(command.apply(long))).toEqual(long);
    expect(warnings.join(" ")).toMatch(/looping/);
  });

  it("örnek olmayan katman ayrılamaz", () => {
    const { doc } = twoWheels();
    expect(() => detachSymbol(doc, "yok")).toThrow();
  });
});
