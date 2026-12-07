import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { parseBplist, unarchiveRoot } from "../src/import/bplist";
import {
  procreateSettings,
  readProcreateBrushes,
  shapeToAlpha,
  type PngDecoder,
} from "../src/import/procreate";

// Procreate fırçalarını içe aktarma (v2.26). Örnek dosya Jay Versluis'in "Plain Stitch" fırçası
// (CC0, LICENSES.md).

declare const process: {
  getBuiltinModule(id: "node:fs"): { readFileSync(path: URL): Uint8Array };
};
const fixture = (name: string) =>
  new Uint8Array(
    process
      .getBuiltinModule("node:fs")
      .readFileSync(new URL(`./fixtures/procreate/${name}`, import.meta.url)),
  );

/** Testte PNG çözülmez: 2 × 1 beyaz-siyah görüntü döner (uç beyaz yerde boya). */
const fakeDecode: PngDecoder = () =>
  Promise.resolve({
    width: 2,
    height: 1,
    rgba: new Uint8Array([255, 255, 255, 255, 0, 0, 0, 255]),
  });

describe("ikili plist", () => {
  it("Procreate'in fırça arşivi okunur ve kök nesne çözülür", () => {
    const archive = unzipSync(fixture("Plain_Stitch.brush"))["Brush.archive"];
    if (!archive) throw new Error("arşiv yok");
    const root = unarchiveRoot(parseBplist(archive));
    expect(root?.["name"]).toBe("Plain Stitch");
    expect(root?.["plotSpacing"]).toBeCloseTo(0.55077);
    expect(root?.["shapeInverted"]).toBe(false);
    // `$null` başvurusu null olur.
    expect(root?.["bundledShapePath"]).toBeNull();
  });

  it("bozuk dosya hata verir", () => {
    expect(() => parseBplist(strToU8("not a plist at all, really not"))).toThrow();
    const broken = strToU8("bplist00");
    expect(() => parseBplist(broken)).toThrow();
  });
});

describe("Procreate ayarları kare'ye", () => {
  it("aralık, jitter (saçılma), şekil saçılması (açı), döndürme, titremeler, incelme, ıslak", () => {
    const notes: string[] = [];
    const settings = procreateSettings(
      {
        plotSpacing: 0.3,
        plotJitter: 4,
        shapeScatter: 0.5,
        shapeRotation: 1,
        dynamicsJitterSize: 0.2,
        dynamicsJitterOpacity: 0.1,
        taperStartLength: 0.8,
        taperEndLength: 0.1,
        shapeRandomise: true,
        dynamicsMix: 0.6,
        dynamicsLoad: 0.5,
        dynamicsWetness: 0.2,
      },
      notes,
    );
    expect(settings).toMatchObject({
      spacing: 30,
      scatter: 0.4,
      angleJitter: 90,
      align: true,
      sizeJitter: 0.2,
      opacityJitter: 0.1,
      taperStart: 0.5,
      taperEnd: 0.1,
      wet: { mix: 0.6, dilution: 0.2, charge: 25 },
    });
    expect(notes).toEqual(["Randomized start angle"]);
    // Karışım yoksa ıslak boya da yok.
    expect(procreateSettings({ dynamicsLoad: 0.4 }, [])).not.toHaveProperty("wet");
  });

  it("uç: beyaz boyadır; ters çevrilmişse siyah; saydam yer boş", () => {
    const image = {
      width: 3,
      height: 1,
      rgba: [255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 0],
    };
    expect([...shapeToAlpha(image, false).alpha]).toEqual([255, 0, 0]);
    expect([...shapeToAlpha(image, true).alpha]).toEqual([0, 255, 0]);
  });
});

describe("dosyalar", () => {
  it(".brush: ad, ayarlar ve uç", async () => {
    const [brush] = await readProcreateBrushes(fixture("Plain_Stitch.brush"), fakeDecode);
    expect(brush?.name).toBe("Plain Stitch");
    expect(brush?.settings.spacing).toBe(55);
    expect(brush?.settings.align).toBe(true);
    expect(brush?.tip).toEqual({ width: 2, height: 1, alpha: new Uint8Array([255, 0]) });
    expect(brush?.notes).toEqual([]);
    expect(brush?.pattern).toBeUndefined();
  });

  it(".brushset: her klasör bir fırça; doku deseni ters çevrilmiş grain olur; uçsuz fırça yaklaşık", async () => {
    const archive = unzipSync(fixture("Plain_Stitch.brush"))["Brush.archive"];
    if (!archive) throw new Error("arşiv yok");
    const png = strToU8("png");
    const set = zipSync({
      "B-uuid/Brush.archive": archive,
      "B-uuid/Shape.png": png,
      "B-uuid/Grain.png": png,
      "A-uuid/Brush.archive": archive,
    });
    const brushes = await readProcreateBrushes(set, fakeDecode);
    expect(brushes).toHaveLength(2);
    // brushset.plist yoksa klasör sırası.
    const [first, second] = brushes;
    expect(first?.notes).toEqual(["Built-in Procreate shape (approximated)"]);
    expect(first?.tip.width).toBe(64);
    expect(second?.pattern).toMatchObject({ width: 2, height: 1, name: "Plain Stitch grain" });
    expect(second?.settings.grain).toMatchObject({
      textureId: "B-uuid/Grain.png",
      mode: "stamp",
      invert: true,
    });
  });

  it("fırçası olmayan zip ve zip olmayan dosya hata verir", async () => {
    await expect(
      readProcreateBrushes(zipSync({ "x.txt": strToU8("x") }), fakeDecode),
    ).rejects.toThrow();
    await expect(readProcreateBrushes(strToU8("nope"), fakeDecode)).rejects.toThrow();
  });

  it("birleşik fırça: iki parça iki fırça olur; Reset klasörü fırça sayılmaz", async () => {
    const archive = unzipSync(fixture("Plain_Stitch.brush"))["Brush.archive"];
    if (!archive) throw new Error("arşiv yok");
    const png = strToU8("png");
    const set = zipSync({
      "A-uuid/Brush.archive": archive,
      "A-uuid/Shape.png": png,
      "A-uuid/Sub01/Brush.archive": archive,
      "A-uuid/Sub01/Shape.png": png,
      "A-uuid/Reset/Brush.archive": archive,
    });
    const brushes = await readProcreateBrushes(set, fakeDecode);
    expect(brushes.map((b) => b.name)).toEqual(["Plain Stitch", "Plain Stitch · Plain Stitch"]);
    expect(brushes[0]?.notes).toEqual(["Combined brush (second part added separately)"]);
  });
});
