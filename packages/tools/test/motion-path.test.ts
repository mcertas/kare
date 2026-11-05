import {
  addLayer,
  createBone,
  createBoneLayer,
  createGroupLayer,
  createVectorLayer,
  getChannel,
  IDENTITY_TRANSFORM,
  motionPath,
  setBoneValues,
  setLayerValues,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

const ev = (x: number, y: number) => ({
  point: { x, y },
  pixelSize: 1,
  shiftKey: false,
  altKey: false,
  modKey: false,
});

/** "ball" (pivot 0,0) 0. karede (100,100), 10. karede (300,100); isteğe bağlı dönük grupta. */
function withBall(rotation = 0): Harness {
  const h = createHarness();
  const ball = { ...createVectorLayer("Ball"), id: "ball" };
  const group = {
    ...createGroupLayer("G", [ball]),
    id: "g",
    transform: { ...IDENTITY_TRANSFORM, rotation },
  };
  h.store.execute(addLayer(h.store.getState().doc, group, null, 1));
  let doc = h.store.getState().doc;
  doc = setLayerValues(doc, "ball", { x: 100, y: 100 }, 0).apply(doc);
  doc = setLayerValues(doc, "ball", { x: 300, y: 100 }, 10, "Move", "linear").apply(doc);
  h.store.reset(doc);
  h.editor.setActiveLayer("ball");
  h.editor.setShowMotionPath(true);
  return h;
}

const pathAt = (doc: KareDocument, frame: number) =>
  motionPath(doc, { kind: "layer", layerId: "ball" }, [frame])[0]?.point;

describe("hareket yolunda sürükleme", () => {
  it("anahtar noktası o karedeki konumu taşır; tek undo adımı, araç etkilenmez", () => {
    const h = withBall();
    h.editor.setTool("select");
    const key = pathAt(h.store.getState().doc, 10);
    if (!key) throw new Error("no path");
    const steps = h.undoSteps();
    h.drag([key.x, key.y], [key.x + 40, key.y - 30]);
    const moved = pathAt(h.store.getState().doc, 10);
    expect(moved?.x).toBeCloseTo(key.x + 40);
    expect(moved?.y).toBeCloseTo(key.y - 30);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.store.getState().past.at(-1)?.label).toBe("Move on path");
    // 0. kare yerinde.
    expect(pathAt(h.store.getState().doc, 0)).toEqual({ x: 100, y: 100 });
  });

  it("ara kare noktası o karede yeni anahtar açar; dönük grupta da imleci izler", () => {
    const h = withBall(90);
    const mid = pathAt(h.store.getState().doc, 5);
    if (!mid) throw new Error("no path");
    h.drag([mid.x, mid.y], [mid.x + 25, mid.y + 15]);
    const doc = h.store.getState().doc;
    const after = pathAt(doc, 5);
    expect(after?.x).toBeCloseTo(mid.x + 25);
    expect(after?.y).toBeCloseTo(mid.y + 15);
    const keys = getChannel(doc.animation, { kind: "layer", layerId: "ball", property: "x" });
    expect(keys?.keys.map((k) => k.frame)).toEqual([0, 5, 10]);
  });

  it("Esc sürüklemeyi iptal eder", () => {
    const h = withBall();
    const key = pathAt(h.store.getState().doc, 10);
    if (!key) throw new Error("no path");
    const before = h.store.getState().doc;
    h.editor.pointerDown(ev(key.x, key.y));
    h.editor.pointerMove(ev(key.x + 50, key.y));
    h.key("Escape");
    h.editor.pointerUp(ev(key.x + 50, key.y));
    expect(h.store.getState().doc).toEqual(before);
  });

  it("yol kapalıyken araç normal çalışır", () => {
    const h = withBall();
    h.editor.setShowMotionPath(false);
    const key = pathAt(h.store.getState().doc, 10);
    if (!key) throw new Error("no path");
    const steps = h.undoSteps();
    h.editor.setTool("select");
    h.drag([key.x, key.y], [key.x + 40, key.y]);
    expect(h.undoSteps()).toBe(steps);
  });

  it("kemik ucunu sürüklemek o karede kemiği döndürür", () => {
    const h = createHarness();
    const rig = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [createBone({ x: 100, y: 100, length: 100 }, "b1")],
    };
    h.store.execute(addLayer(h.store.getState().doc, rig, null, 1));
    let doc = h.store.getState().doc;
    doc = setBoneValues(doc, "rig", "b1", { angle: 0 }, 10, "Turn", "linear").apply(doc);
    h.store.reset(doc);
    h.editor.setActiveLayer("rig");
    h.editor.setSelectedBone("b1");
    h.editor.setShowMotionPath(true);
    h.editor.setFrame(10);
    // Uç (200, 100); aşağı çekmek 90° döndürür.
    h.drag([200, 100], [100, 200]);
    const tip = motionPath(
      h.store.getState().doc,
      { kind: "bone", layerId: "rig", boneId: "b1" },
      [10],
    )[0]?.point;
    expect(tip?.x).toBeCloseTo(100);
    expect(tip?.y).toBeCloseTo(200);
  });
});
