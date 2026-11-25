import { describe, expect, it } from "vitest";
import {
  bindLayer,
  bindPoints,
  canGroupLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createImageLayer,
  createSwitchLayer,
  createVectorLayer,
  findLayer,
  flexiBindLayer,
  groupLayer,
  locateLayer,
  unboundRigLayers,
  type BoneLayer,
  type KareDocument,
} from "../src";
import { shape } from "./fixtures";

// Kullanılabilirlik 2. bölüm (v2.16): katmanı gruplama ve iskeletteki bağsız çizimler.

describe("groupLayer", () => {
  it("katmanı yerinde yeni bir grubun içine alır; layer comp'lar grubu da gösterir; geri alınır", () => {
    const a = createVectorLayer("A");
    const b = createVectorLayer("B");
    const doc: KareDocument = {
      ...createDocument(),
      layers: [a, b],
      comps: [{ id: "c1", name: "Comp", layers: [a.id] }],
    };
    const { command, layerId } = groupLayer(doc, a.id, "Group 1");
    const next = command.apply(doc);
    expect(next.layers.map((l) => l.id)).toEqual([layerId, b.id]);
    expect(locateLayer(next.layers, a.id)?.parent?.id).toBe(layerId);
    expect(findLayer(next, layerId)?.name).toBe("Group 1");
    expect(next.comps?.[0]?.layers).toEqual([a.id, layerId]);
    expect(command.revert(next)).toEqual(doc);
  });

  it("grubun içindeki katman da gruplanır; switch'in alt katmanı gruplanamaz", () => {
    const inner = createVectorLayer("Inner");
    const mouth = createVectorLayer("Mouth");
    const doc: KareDocument = {
      ...createDocument(),
      layers: [createGroupLayer("G", [inner]), createSwitchLayer("S", [mouth])],
    };
    const { command, layerId } = groupLayer(doc, inner.id, "Group 2");
    expect(locateLayer(command.apply(doc).layers, inner.id)?.parent?.id).toBe(layerId);
    expect(canGroupLayer(doc, mouth.id)).toBe(false);
    expect(() => groupLayer(doc, mouth.id, "X")).toThrow();
  });
});

describe("unboundRigLayers", () => {
  function rigDoc() {
    const drawing = {
      ...createVectorLayer("Arm"),
      shapes: [
        shape("s", [
          [0, 0],
          [10, 0],
          [10, 10],
        ]),
      ],
    };
    const empty = createVectorLayer("Empty");
    const picture = createImageLayer("Photo", "data:,", 10, 10);
    const bone = createBone({ name: "Upper" });
    const rig: BoneLayer = {
      ...createBoneLayer("Skeleton", [drawing, empty, createGroupLayer("G", [picture])]),
      bones: [bone],
    };
    const doc: KareDocument = { ...createDocument(), layers: [rig] };
    return { doc, rig, drawing, picture, bone };
  }
  const rigIn = (doc: KareDocument) => doc.layers[0] as BoneLayer;

  it("bağsız çizim ve resimleri bulur; boş katman sayılmaz", () => {
    const { rig, drawing, picture } = rigDoc();
    expect(unboundRigLayers(rig).map((l) => l.id)).toEqual([drawing.id, picture.id]);
  });

  it("katı, esnek ya da nokta bağı olan katman bağlı sayılır; bağlı grubun içi de", () => {
    const { doc, drawing, picture, bone } = rigDoc();
    const flexi = flexiBindLayer(doc, picture.id, null).apply(doc);
    expect(unboundRigLayers(rigIn(flexi)).map((l) => l.id)).toEqual([drawing.id]);
    const firstPoint = drawing.shapes[0]?.contours[0]?.points[0]?.id ?? "";
    const pointBound = bindPoints(flexi, drawing.id, [firstPoint], bone.id).apply(flexi);
    expect(unboundRigLayers(rigIn(pointBound))).toEqual([]);
    const group = rigIn(doc).children[2]?.id ?? "";
    const groupBound = bindLayer(doc, group, bone.id).apply(doc);
    expect(unboundRigLayers(rigIn(groupBound)).map((l) => l.id)).toEqual([drawing.id]);
  });

  it("kemiksiz iskelette öneri yok", () => {
    const { rig } = rigDoc();
    expect(unboundRigLayers({ ...rig, bones: [] })).toEqual([]);
  });
});
