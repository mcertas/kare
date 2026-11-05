import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  activeBoneSet,
  bindLayer,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createSwitchLayer,
  createVectorLayer,
  evaluate,
  findLayer,
  pasteLayer,
  setActiveBoneSet,
  setBoneParentAt,
  setBoneValues,
  updateBone,
  type BoneLayer,
  type KareDocument,
} from "../src";

/** El (kola bağlı) ve top (kök): top 30. karede ele geçer. */
function scene(): KareDocument {
  const arm = { ...createBone({ x: 0, y: 0, length: 100 }), id: "arm" };
  const ball = { ...createBone({ x: 200, y: 0, length: 10 }), id: "ball" };
  const rig: BoneLayer = { ...createBoneLayer("Rig"), id: "rig", bones: [arm, ball] };
  return { ...createDocument(), layers: [rig] };
}

const boneOrigin = (d: KareDocument, frame: number, id: string) => {
  const layer = evaluate(d, frame).layers.find((l) => l.id === "rig");
  const bone = layer?.kind === "bone" ? layer.bones.find((b) => b.id === id) : undefined;
  const p = transformPoint(bone?.matrix ?? [1, 0, 0, 1, 0, 0], { x: 0, y: 0 });
  return { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 };
};

describe("canlandırılmış ebeveyn", () => {
  it("ebeveyn bir karede değişir, kemik yerinden oynamaz, sonra yeni ebeveyni izler", () => {
    let d = scene();
    d = setBoneValues(d, "rig", "arm", { angle: 0 }, 30, "Arm", "linear").apply(d);
    d = setBoneValues(d, "rig", "arm", { angle: 90 }, 60, "Arm", "linear").apply(d);
    const before = boneOrigin(d, 30, "ball");
    const command = setBoneParentAt(d, "rig", "ball", "arm", 30, "linear");
    const next = command.apply(d);
    expect(boneOrigin(next, 30, "ball")).toEqual(before);
    expect(boneOrigin(next, 29, "ball")).toEqual(boneOrigin(d, 29, "ball"));
    // 60. karede kol 90° döndü: top kolun ucunun ötesinde, aşağıda.
    expect(boneOrigin(next, 60, "ball")).toEqual({ x: 0, y: 200 });
    // 0. karede kayıtlı ebeveyn yok.
    expect(boneOrigin(next, 0, "ball")).toEqual({ x: 200, y: 0 });
    expect(next.animation.boneParents?.ball?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, ""],
      [30, "arm"],
    ]);
    expect(command.revert(next)).toEqual(d);
    expect(() => setBoneParentAt(d, "rig", "arm", "arm", 10)).toThrow();
  });

  it("kopyalanan kemik katmanında ebeveyn kanalı yeni kimliklere taşınır", () => {
    let d = scene();
    d = setBoneParentAt(d, "rig", "ball", "arm", 30).apply(d);
    const clip = copyLayer(d, "rig");
    if (!clip) throw new Error();
    const pasted = pasteLayer(d, clip, null, 1);
    d = pasted.command.apply(d);
    const copy = findLayer(d, pasted.layerId);
    if (copy?.type !== "bone") throw new Error();
    const [newArm, newBall] = copy.bones.map((b) => b.id);
    expect(d.animation.boneParents?.[newBall ?? ""]?.keys.at(-1)?.value).toBe(newArm);
  });
});

describe("kemik setleri", () => {
  function sets(): KareDocument {
    const front = { ...createBone({ length: 50 }), id: "front", set: "Front" };
    const side = { ...createBone({ length: 50 }), id: "side", set: "Side" };
    const drawing = { ...createVectorLayer("Body"), id: "body" };
    const views = {
      ...createSwitchLayer("Views", [
        { ...createVectorLayer("Side"), id: "v-side" },
        { ...createVectorLayer("Front"), id: "v-front" },
      ]),
      id: "views",
    };
    const rig: BoneLayer = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [front, side],
      children: [drawing, views],
    };
    let d: KareDocument = { ...createDocument(), layers: [rig] };
    d = bindLayer(d, "body", "side").apply(d);
    return d;
  }

  it("etkin set anahtarlanır; diğer setin kemikleri gizli ve etkisiz; switch seti izler", () => {
    let d = sets();
    const rig = () => {
      const layer = findLayer(d, "rig");
      if (layer?.type !== "bone") throw new Error();
      return layer;
    };
    expect(activeBoneSet(rig(), d.animation, 0)).toBe("Front");
    d = setBoneValues(d, "rig", "side", { angle: 90 }, 10, "Turn", "linear").apply(d);
    const at = (frame: number) => evaluate(d, frame).layers;
    const bodyMatrix = (frame: number) => at(frame).find((l) => l.id === "body")?.matrix;
    // Side seti etkin değil: çizim kemikle dönmez, kemik gizli.
    expect(bodyMatrix(10)).toEqual([1, 0, 0, 1, 0, 0]);
    const rigAt = at(10).find((l) => l.id === "rig");
    expect(rigAt?.kind === "bone" && rigAt.bones.find((b) => b.id === "side")?.hidden).toBe(true);

    d = setActiveBoneSet(d, "rig", "Side", 5).apply(d);
    expect(activeBoneSet(rig(), d.animation, 4)).toBe("Front");
    expect(activeBoneSet(rig(), d.animation, 5)).toBe("Side");
    expect(bodyMatrix(10)?.[1]).toBeCloseTo(1);
    const views = (frame: number) => {
      const layer = at(frame).find((l) => l.id === "views");
      return layer?.kind === "switch" ? layer.activeChildId : undefined;
    };
    expect(views(0)).toBe("v-front");
    expect(views(10)).toBe("v-side");
    // 0. karede kayıtlı set değişir.
    d = setActiveBoneSet(sets(), "rig", "Side", 0).apply(sets());
    expect(findLayer(d, "rig")).toMatchObject({ activeSet: "Side" });
  });
});

describe("gecikmeli takip", () => {
  it("kemik üst kemiğin dönüşünü geriden izler, hareket durunca yetişir", () => {
    const root = { ...createBone({ length: 100 }), id: "root" };
    const tail = { ...createBone({ x: 100, length: 100, parentId: "root" }), id: "tail" };
    const rig: BoneLayer = { ...createBoneLayer("Rig"), id: "rig", bones: [root, tail] };
    let d: KareDocument = { ...createDocument(), layers: [rig] };
    d = setBoneValues(d, "rig", "root", { angle: 0 }, 0, "Turn", "linear").apply(d);
    d = setBoneValues(d, "rig", "root", { angle: 90 }, 10, "Turn", "linear").apply(d);
    const tailAngle = (doc: KareDocument, frame: number) => {
      const layer = evaluate(doc, frame).layers.find((l) => l.id === "rig");
      const m = layer?.kind === "bone" ? layer.bones.find((b) => b.id === "tail")?.matrix : null;
      return m ? (Math.atan2(m[1], m[0]) * 180) / Math.PI : NaN;
    };
    const rigid = tailAngle(d, 8);
    d = updateBone(d, "rig", "tail", { delay: { frames: 4, amount: 1 } }).apply(d);
    // Dönerken geride kalır (açısı daha küçük), durduktan sonra yetişir.
    expect(tailAngle(d, 8)).toBeLessThan(rigid - 5);
    expect(tailAngle(d, 30)).toBeCloseTo(90);
    expect(tailAngle(d, 0)).toBeCloseTo(0);
  });
});
