import {
  createDocument,
  createDocumentStore,
  setBoneValues,
  type BoneLayer,
  type ImageLayer,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { writePsd, type Layer as PsdLayer } from "ag-psd";
import { describe, expect, it } from "vitest";
import { importPsd } from "../src/import/psd";
import { reimportPsd, reportText } from "../src/import/reimport";

// PSD'yi yeniden içe aktarma (v2.3): eşleşen resimler güncellenir, kemikler, bağlar ve
// animasyon korunur; yeni katmanlar eklenir, artık olmayanlar silinmez.

const pixels = (width: number, height: number, rgba: readonly number[]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(rgba, i * 4);
  return { width, height, data } as unknown as ImageData;
};
const image = (
  name: string,
  left: number,
  top: number,
  width: number,
  height: number,
  rgba: readonly number[] = [200, 120, 80, 255],
): PsdLayer => ({ name, left, top, imageData: pixels(width, height, rgba) });

/** v1: omuz–dirsek–el kolu. v2: ön kol yeniden boyanmış ve kaymış, el eklenmiş, üst kol yok. */
function arm(version: 1 | 2): ArrayBuffer {
  const forearm =
    version === 1
      ? [image("elbow [origin]", 198, 98, 4, 4), image("Lower", 200, 90, 100, 20)]
      : [
          image("elbow [origin]", 198, 98, 4, 4),
          image("Lower", 210, 92, 90, 16, [10, 200, 10, 255]),
          image("Hand", 300, 90, 20, 20),
        ];
  return writePsd(
    {
      width: 400,
      height: 300,
      children: [
        image("Body", 20, 20, 50, 50),
        {
          name: "Arm [bone]",
          children: [
            image("shoulder [origin]", 98, 98, 4, 4),
            ...(version === 1 ? [image("Upper [flex]", 100, 90, 100, 20)] : []),
            { name: "Forearm [bone]", children: forearm },
          ],
        },
      ],
    },
    { generateThumbnail: false },
  );
}

function imported(version: 1 | 2) {
  const result = importPsd(arm(version), "Hero");
  if (!result.ok) throw new Error(result.error);
  return result.result;
}

function find(layers: readonly Layer[], name: string): Layer | undefined {
  for (const layer of layers) {
    if (layer.name === name) return layer;
    if ("children" in layer) {
      const found = find(layer.children, name);
      if (found) return found;
    }
  }
  return undefined;
}

/** v1 içe aktarılmış, ön kol 10. karede canlandırılmış doküman. */
function animated(): { doc: KareDocument; rig: BoneLayer } {
  const rig = imported(1).layer as BoneLayer;
  let doc: KareDocument = { ...createDocument(), layers: [rig] };
  const forearm = rig.bones.find((b) => b.name === "Forearm");
  if (!forearm) throw new Error("kemik yok");
  doc = setBoneValues(doc, rig.id, forearm.id, { angle: 45 }, 10).apply(doc);
  return { doc, rig };
}

describe("PSD'yi yeniden içe aktarma", () => {
  it("eşleşen resimler güncellenir; kimlik, bağ ve animasyon korunur", () => {
    const { doc, rig } = animated();
    const before = find(rig.children, "Lower") as ImageLayer;
    const reimport = reimportPsd(doc, rig.id, imported(2), "hero.psd");
    if (!reimport) throw new Error("güncellenmedi");
    const next = reimport.command.apply(doc);
    const root = next.layers[0] as BoneLayer;
    const lower = find(root.children, "Lower") as ImageLayer;
    expect(lower.id).toBe(before.id);
    expect(lower.src).not.toBe(before.src);
    expect([lower.width, lower.height]).toEqual([90, 16]);
    expect(lower.transform).toMatchObject({ x: 210, y: 92, pivotX: 45, pivotY: 8 });
    // Kemikler, bağ ve animasyon aynı.
    expect(root.bones).toEqual(rig.bones);
    expect(root.layerBindings?.[lower.id]).toBe(rig.layerBindings?.[before.id]);
    expect(next.animation).toBe(doc.animation);
  });

  it("yeni katman doğru gruba eklenir ve aynı adlı kemiğe bağlanır; eksik olan kalır", () => {
    const { doc, rig } = animated();
    const reimport = reimportPsd(doc, rig.id, imported(2), "hero.psd");
    if (!reimport) throw new Error("güncellenmedi");
    // Gövde aynı kaldığı için sayılmaz; yalnızca ön kol değişti.
    expect(reimport.report).toEqual({ updated: 1, added: ["Hand"], missing: ["Upper"] });
    const root = reimport.command.apply(doc).layers[0] as BoneLayer;
    const forearmGroup = find(root.children, "Forearm");
    const names =
      forearmGroup && "children" in forearmGroup ? forearmGroup.children.map((l) => l.name) : [];
    expect(names).toEqual(["Lower", "Hand"]);
    const hand = find(root.children, "Hand");
    const forearmBone = root.bones.find((b) => b.name === "Forearm");
    expect(hand && root.layerBindings?.[hand.id]).toBe(forearmBone?.id);
    // Eksik üst kol silinmez, esnek bağı da kalır.
    const upper = find(root.children, "Upper");
    expect(upper).toBeDefined();
    expect(upper && root.flexiBindings?.[upper.id]).toBeNull();
    expect(reportText(reimport.report)).toEqual([
      "1 picture updated",
      "added: Hand",
      "no longer in the file (kept): Upper",
    ]);
  });

  it("tek geri alma adımı", () => {
    const { doc, rig } = animated();
    const store = createDocumentStore(doc);
    const reimport = reimportPsd(doc, rig.id, imported(2), "hero.psd");
    if (!reimport) throw new Error("güncellenmedi");
    store.execute(reimport.command);
    expect(store.getState().past.at(-1)?.label).toBe("Reimport hero.psd");
    store.undo();
    expect(store.getState().doc).toEqual(doc);
  });

  it("hedef yoksa ya da kapsayıcı değilse null", () => {
    const { doc } = animated();
    expect(reimportPsd(doc, "yok", imported(2), "x.psd")).toBeNull();
    const body = find(doc.layers, "Body");
    expect(body && reimportPsd(doc, body.id, imported(2), "x.psd")).toBeNull();
  });
});
