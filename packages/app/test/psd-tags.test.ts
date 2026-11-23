import {
  createDocument,
  evaluate,
  setBoneValues,
  type BoneLayer,
  type GroupLayer,
  type ImageLayer,
  type KareDocument,
  type Layer,
  type SwitchLayer,
} from "@kare/core";
import { transformPoint } from "@kare/geometry";
import { readJson, serializeJson } from "@kare/io";
import { writePsd, type Layer as PsdLayer, type Psd } from "ag-psd";
import { describe, expect, it } from "vitest";
import { buildPsdImport, importPsd, parseTags, psdHasTags, readPsdFile } from "../src/import/psd";

// PSD katman adı etiketleri (v2.3): [bone], [origin], [flex], [switch], [merge], [mask], [ignore].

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
  extra: Partial<PsdLayer> = {},
): PsdLayer => ({ name, left, top, imageData: pixels(width, height, rgba), ...extra });

/** Omuzdan dirseğe üst kol, dirsekten ele ön kol; ağız switch'i, maskeli göz, birleşen saç. */
function rigged(): ArrayBuffer {
  const psd: Psd = {
    width: 400,
    height: 300,
    children: [
      image("Notes [ignore]", 0, 0, 50, 50),
      {
        name: "Arm [bone]",
        children: [
          image("shoulder [origin]", 98, 98, 4, 4),
          image("Upper [flex]", 100, 90, 100, 20),
          {
            name: "Forearm [bone]",
            children: [image("elbow [origin]", 198, 98, 4, 4), image("Lower", 200, 90, 100, 20)],
          },
        ],
      },
      {
        name: "Mouth [switch]",
        children: [
          image("O", 20, 200, 10, 10),
          image("A", 20, 200, 10, 10, undefined, { hidden: true }),
        ],
      },
      {
        name: "Eye [mask]",
        children: [image("White", 60, 200, 20, 10), image("Pupil", 66, 202, 6, 6, [0, 0, 0, 255])],
      },
      {
        name: "Hair [merge]",
        children: [
          image("Back", 120, 200, 10, 10, [255, 0, 0, 255]),
          image("Front", 125, 200, 10, 10, [0, 0, 255, 255], { opacity: 0.5 }),
        ],
      },
      image("Hat [foo]", 300, 10, 10, 10),
    ],
  };
  return writePsd(psd, { generateThumbnail: false });
}

function imported(options = {}) {
  const result = importPsd(rigged(), "Hero", options);
  if (!result.ok) throw new Error(result.error);
  return result.result;
}

const byName = (layers: readonly Layer[], name: string): Layer => {
  for (const layer of layers) {
    if (layer.name === name) return layer;
    if ("children" in layer) {
      const found = byNameOrNull(layer.children, name);
      if (found) return found;
    }
  }
  throw new Error(`katman yok: ${name}`);
};
const byNameOrNull = (layers: readonly Layer[], name: string): Layer | null => {
  try {
    return byName(layers, name);
  } catch {
    return null;
  }
};

describe("PSD etiketleri", () => {
  it("etiketler addan ayrılır; bilinmeyenler ayrıca döner", () => {
    expect(parseTags("Upper arm [bone] [FLEX]")).toEqual({
      name: "Upper arm",
      tags: new Set(["bone", "flex"]),
      unknown: [],
    });
    expect(parseTags("Hat [foo]")).toMatchObject({ name: "Hat", unknown: ["foo"] });
    expect(parseTags("[ignore]").name).toBe("");
  });

  it("[bone] kemik katmanı kurar; [origin] eklemdir; zincir ebeveyn kemikle", () => {
    const { layer, summary } = imported();
    expect(layer.type).toBe("bone");
    const rig = layer as BoneLayer;
    expect(rig.name).toBe("Hero");
    expect(rig.bones.map((b) => b.name)).toEqual(["Arm", "Forearm"]);
    const [arm, forearm] = rig.bones;
    // Üst kol: omuzdan (100, 100) dirseğe, 100 birim, yatay.
    expect(arm).toMatchObject({ parentId: null, length: 100 });
    expect(arm?.x).toBeCloseTo(100, 6);
    expect(arm?.y).toBeCloseTo(100, 6);
    expect(arm?.angle).toBeCloseTo(0, 6);
    // Ön kol: üst kolun ucunda (yerel x = 100), aynı yönde.
    expect(forearm).toMatchObject({ parentId: arm?.id, length: 100 });
    expect(forearm?.x).toBeCloseTo(100, 6);
    expect(forearm?.y).toBeCloseTo(0, 6);
    expect(summary).toMatchObject({ bones: 2, flexible: 1, switches: 1, masks: 1, merged: 1 });
    // [origin] işaretleri içe aktarılmaz; adlardan etiketler silinir.
    expect(byNameOrNull(rig.children, "shoulder")).toBeNull();
    expect(byName(rig.children, "Arm").type).toBe("group");
  });

  it("[flex] esnek, diğerleri en yakın üst kemiğe katı bağlanır", () => {
    const rig = imported().layer as BoneLayer;
    const upper = byName(rig.children, "Upper");
    const lower = byName(rig.children, "Lower");
    const forearm = rig.bones[1];
    expect(rig.flexiBindings).toEqual({ [upper.id]: null });
    expect(rig.layerBindings).toEqual({ [lower.id]: forearm?.id });
  });

  it("ön kol dönünce bağlı resim dirsek etrafında döner, esnek üst kol bükülür", () => {
    const rig = imported().layer as BoneLayer;
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    const forearm = rig.bones[1];
    if (!forearm) throw new Error("kemik yok");
    doc = setBoneValues(doc, rig.id, forearm.id, { angle: 90 }, 10).apply(doc);
    const scene = evaluate(doc, 10);
    const lowerId = byName(rig.children, "Lower").id;
    const resolved = scene.layers.find((l) => l.id === lowerId);
    if (resolved?.kind !== "image") throw new Error("resim yok");
    // Ön kolun ucu (300, 100) dirsek (200, 100) etrafında 90°: (200, 200).
    const tip = transformPoint(resolved.matrix, { x: 100, y: 10 });
    expect(tip.x).toBeCloseTo(200, 6);
    expect(tip.y).toBeCloseTo(200, 6);
    const upperId = byName(rig.children, "Upper").id;
    const upper = scene.layers.find((l) => l.id === upperId);
    expect(upper?.kind === "image" && upper.mesh !== null).toBe(true);
  });

  it("[switch], [mask], [merge], [ignore] ve bilinmeyen etiket", () => {
    const { layer, warnings } = imported();
    const mouth = byName(layer.children, "Mouth") as SwitchLayer;
    expect(mouth.type).toBe("switch");
    expect(mouth.children.map((l) => l.name)).toEqual(["O", "A"]);
    const eye = byName(layer.children, "Eye") as GroupLayer;
    expect(eye.mask).toEqual({ show: true });
    const hair = byName(layer.children, "Hair") as ImageLayer;
    expect(hair).toMatchObject({ type: "image", width: 15, height: 10 });
    expect(hair.transform).toMatchObject({ x: 120, y: 200 });
    expect(byNameOrNull(layer.children, "Notes")).toBeNull();
    expect(byName(layer.children, "Hat").type).toBe("image");
    expect(warnings.join(" ")).toMatch(/\[foo\]/);
  });

  it("gizlileri atla seçeneği gizli katmanları içe aktarmaz", () => {
    const { layer, summary } = imported({ skipHidden: true });
    const mouth = byName(layer.children, "Mouth") as SwitchLayer;
    expect(mouth.children.map((l) => l.name)).toEqual(["O"]);
    expect(summary.hidden).toBe(1);
  });

  it("okunan dosya seçeneklerle yeniden kurulabilir; etiket yoksa düz grup", () => {
    const read = readPsdFile(rigged());
    if (!read.ok) throw new Error(read.error);
    expect(psdHasTags(read.file)).toBe(true);
    const plain = writePsd(
      { width: 10, height: 10, children: [image("Only", 0, 0, 5, 5)] },
      { generateThumbnail: false },
    );
    const plainRead = readPsdFile(plain);
    if (!plainRead.ok) throw new Error(plainRead.error);
    expect(psdHasTags(plainRead.file)).toBe(false);
    const built = buildPsdImport(plainRead.file, "P");
    expect(built.ok && built.result.layer.type).toBe("group");
  });

  it("sonuç geçerli bir doküman; kaydedilip açılır", () => {
    const doc = { ...createDocument(), layers: [imported().layer] };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    expect(() => evaluate(doc, 0)).not.toThrow();
  });
});
