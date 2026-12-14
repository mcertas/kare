import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  bakeBonePhysics,
  bonePhysicsAt,
  createBone,
  createBoneLayer,
  createDocument,
  evaluate,
  findLayer,
  setBonePhysics,
  setBoneValues,
  setLayerValues,
  type BoneLayer,
  type BonePhysics,
  type KareDocument,
} from "../src";

// Kemik fiziği (v2.13).

const LOOSE: BonePhysics = { stiffness: 0.2, damping: 0.2, gravity: 0 };

/** Gövde (kök) ve ucuna bağlı kuyruk (sağa uzanır); katman 10 karede 300 birim iner ve durur. */
function rig(physics: BonePhysics | null = LOOSE): KareDocument {
  const body = { ...createBone({ x: 0, y: 0, length: 100 }), id: "body" };
  const tail = {
    ...createBone({ parentId: "body", x: 100, y: 0, length: 100 }),
    id: "tail",
    ...(physics ? { physics } : {}),
  };
  const layer: BoneLayer = { ...createBoneLayer("Rig"), id: "rig", bones: [body, tail] };
  const doc: KareDocument = { ...createDocument({ duration: 120 }), layers: [layer] };
  return setLayerValues(doc, "rig", { y: 300 }, 10, "Move", "linear").apply(doc);
}

const boneLayer = (doc: KareDocument) => findLayer(doc, "rig") as BoneLayer;

/** Kuyruğun fizik farkı (derece). */
const offset = (doc: KareDocument, frame: number) =>
  bonePhysicsAt(boneLayer(doc), doc.animation, frame).get("tail")?.angle ?? 0;

/** Kuyruğun ucunun sahnedeki yeri. */
function tailTip(doc: KareDocument, frame: number) {
  const layer = evaluate(doc, frame).layers.find((l) => l.id === "rig");
  const bone = layer?.kind === "bone" ? layer.bones.find((b) => b.id === "tail") : undefined;
  return transformPoint(bone?.matrix ?? [1, 0, 0, 1, 0, 0], { x: bone?.values.length ?? 0, y: 0 });
}

describe("kemik fiziği", () => {
  it("0. karede fark yok; hareket ederken kuyruk geride kalır, durunca yerine döner", () => {
    const doc = rig();
    expect(offset(doc, 0)).toBe(0);
    // İnerken uç geride (yukarıda) kalır: kuyruk saat yönünün tersine döner.
    expect(Math.abs(offset(doc, 6))).toBeGreaterThan(5);
    // Sahnedeki uç da kinematik yerinden farklı.
    const kinematic = rig(null);
    expect(tailTip(doc, 6).y).toBeLessThan(tailTip(kinematic, 6).y);
    // Uzun süre sonra sönümlenir.
    expect(Math.abs(offset(doc, 119))).toBeLessThan(0.5);
  });

  it("fiziksiz kemikte fark yok; aynı kare hep aynı sonucu verir", () => {
    expect(offset(rig(null), 6)).toBe(0);
    const a = rig();
    const first = offset(a, 30);
    // Önbellek sırası sonucu değiştirmez: ileri sonra geri, yeni dokümanda doğrudan.
    offset(a, 80);
    expect(offset(a, 30)).toBeCloseTo(first, 9);
    expect(offset(rig(), 30)).toBeCloseTo(first, 9);
  });

  it("tam olmayan kare komşu karelerin arasındadır", () => {
    const doc = rig();
    const lo = offset(doc, 5);
    const hi = offset(doc, 6);
    expect(offset(doc, 5.5)).toBeCloseTo((lo + hi) / 2, 9);
  });

  it("sert yay daha az geride kalır", () => {
    const stiff = rig({ stiffness: 0.9, damping: 0.5, gravity: 0 });
    expect(Math.abs(offset(stiff, 6))).toBeLessThan(Math.abs(offset(rig(), 6)));
  });

  it("yerçekimi kuyruğu aşağı sarkıtır", () => {
    const heavy = rig({ stiffness: 0.1, damping: 0.4, gravity: 1 });
    // y aşağı: aşağı sarkma açıyı artırır (saat yönü).
    expect(offset(heavy, 110)).toBeGreaterThan(10);
    expect(tailTip(heavy, 110).y).toBeGreaterThan(tailTip(rig(null), 110).y + 5);
  });

  it("ebeveyn hızla dönünce çocuk geride kalır", () => {
    const base = rig();
    const still: KareDocument = {
      ...base,
      animation: { ...base.animation, layers: {} },
    };
    const turned = setBoneValues(still, "rig", "body", { angle: 90 }, 5, "linear").apply(still);
    // Gövde saat yönünde döner; kuyruk geride kalır (ters yönde fark).
    expect(offset(turned, 4)).toBeLessThan(-3);
  });

  it("ayar komutu açar, kapatır ve geri alınır", () => {
    const doc = rig(null);
    const command = setBonePhysics(doc, "rig", "tail", LOOSE);
    const on = command.apply(doc);
    expect(boneLayer(on).bones[1]?.physics).toEqual(LOOSE);
    const off = setBonePhysics(on, "rig", "tail", null).apply(on);
    expect(boneLayer(off).bones[1]).not.toHaveProperty("physics");
    expect(command.revert(on)).toEqual(doc);
  });

  it("pişirme her kareye açı anahtarı yazar ve aynı hareketi verir", () => {
    const doc = rig();
    const command = bakeBonePhysics(doc, "rig");
    const baked = command.apply(doc);
    expect(boneLayer(baked).bones[1]).not.toHaveProperty("physics");
    // 0..120 (v2.27).
    expect(baked.animation.bones["tail"]?.angle?.keys).toHaveLength(121);
    for (const frame of [3, 6, 20, 60]) {
      const a = tailTip(doc, frame);
      const b = tailTip(baked, frame);
      expect(b.x).toBeCloseTo(a.x, 1);
      expect(b.y).toBeCloseTo(a.y, 1);
    }
    expect(command.revert(baked)).toEqual(doc);
    expect(() => bakeBonePhysics(rig(null), "rig")).toThrow();
  });
});

describe("konum ve ölçek dinamiği (v2.23)", () => {
  const physicsOf = (doc: KareDocument, frame: number) =>
    bonePhysicsAt(boneLayer(doc), doc.animation, frame).get("tail");

  it("konum dinamiği: başlangıç hareketin arkasından gelir ve yerine döner", () => {
    const doc = rig({ ...LOOSE, angle: false, position: { stiffness: 0.2, damping: 0.2 } });
    // Katman aşağı iner (y artar): başlangıç geride, yukarıda kalır (yerel y negatif).
    const moving = physicsOf(doc, 6);
    expect(moving?.y ?? 0).toBeLessThan(-5);
    expect(moving?.angle).toBe(0);
    expect(Math.abs(physicsOf(doc, 119)?.y ?? 0)).toBeLessThan(0.5);
    // Sahnede kuyruğun ucu kinematik yerinden yukarıda.
    expect(tailTip(doc, 6).y).toBeLessThan(tailTip(rig(null), 6).y - 5);
  });

  it("pin kemikte de konum dinamiği çalışır", () => {
    const base = rig(null);
    const layer = boneLayer(base);
    const pin = {
      ...createBone({ parentId: "body", x: 50, y: 0, length: 0 }),
      id: "cheek",
      pin: true,
      physics: { ...LOOSE, position: { stiffness: 0.2, damping: 0.2 } },
    };
    const doc: KareDocument = {
      ...base,
      layers: [{ ...layer, bones: [...layer.bones, pin] }],
    };
    const o = bonePhysicsAt(boneLayer(doc), doc.animation, 6).get("cheek");
    expect(o?.y ?? 0).toBeLessThan(-5);
  });

  it("ölçek dinamiği: hızlanan katmanda kemik uzar ya da kısalır, sonra 1'e döner", () => {
    // Kuyruk aşağı bakar: katman aşağı inerken uç geride kalır, kemik kısalır.
    const doc = rig({ ...LOOSE, angle: false, scale: { stiffness: 0.2, damping: 0.2 } });
    const tilted = setBoneValues(doc, "rig", "tail", { angle: 90 }, 0).apply(doc);
    const moving = physicsOf(tilted, 4)?.scale ?? 1;
    expect(Math.abs(moving - 1)).toBeGreaterThan(0.05);
    expect(physicsOf(tilted, 4)?.angle).toBe(0);
    expect(physicsOf(tilted, 119)?.scale ?? 0).toBeCloseTo(1, 2);
  });

  it("pişirme konum ve ölçek anahtarlarını da yazar, aynı hareketi verir", () => {
    const doc = rig({
      ...LOOSE,
      position: { stiffness: 0.3, damping: 0.3 },
      scale: { stiffness: 0.3, damping: 0.3 },
    });
    const baked = bakeBonePhysics(doc, "rig").apply(doc);
    const channels = baked.animation.bones["tail"] ?? {};
    expect(Object.keys(channels).sort()).toEqual(["angle", "scale", "x", "y"]);
    for (const frame of [3, 6, 20]) {
      const a = tailTip(doc, frame);
      const b = tailTip(baked, frame);
      expect(b.x).toBeCloseTo(a.x, 0);
      expect(b.y).toBeCloseTo(a.y, 0);
    }
  });
});
