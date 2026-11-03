import { IDENTITY } from "@kare/geometry";
import { autoKey, omitKeys, withChannel } from "../animation";
import {
  baseBoneValues,
  canReparentBone,
  localValuesFor,
  restBoneMatrices,
  type BoneValues,
} from "../bones";
import type { Command } from "../command";
import type { AnimatableBoneProperty, Animation, Bone, BoneLayer, KareDocument } from "../document";
import type { Id } from "../ids";
import { DEFAULT_INTERPOLATION } from "../interpolation";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

function boneLayer(doc: KareDocument, layerId: Id): BoneLayer {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  return layer;
}

export function findBone(layer: BoneLayer, boneId: Id): Bone | undefined {
  return layer.bones.find((b) => b.id === boneId);
}

function requireBone(layer: BoneLayer, boneId: Id): Bone {
  const bone = findBone(layer, boneId);
  if (!bone) throw new Error(`Bone not found: ${boneId}`);
  return bone;
}

/** Kemik katmanının kemik dizisini değiştiren katman ağacı. */
function withBones(doc: KareDocument, layerId: Id, bones: readonly Bone[]) {
  return mapLayer(doc.layers, layerId, (l) => (l.type === "bone" ? { ...l, bones } : l));
}

export function addBone(doc: KareDocument, layerId: Id, bone: Bone): Command {
  const layer = boneLayer(doc, layerId);
  return patchDocument(doc, "Add bone", {
    layers: withBones(doc, layerId, [...layer.bones, bone]),
  });
}

export type BonePatch = Partial<Pick<Bone, "name" | "color" | "hidden">>;

/** Ad, renk, görünürlük gibi canlandırılmayan özellikleri değiştirir. */
export function updateBone(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  patch: BonePatch,
  label = "Edit bone",
): Command {
  const layer = boneLayer(doc, layerId);
  requireBone(layer, boneId);
  const bones = layer.bones.map((b) => (b.id === boneId ? { ...b, ...patch } : b));
  return patchDocument(doc, label, { layers: withBones(doc, layerId, bones) });
}

/**
 * Çocuk kemiklerin yeni ebeveyn altındaki değerleri: dinlenme duruşundaki yerleri değişmesin.
 * `parentOf` her kemiğin yeni ebeveynini verir.
 */
function keepRestPose(
  bones: readonly Bone[],
  changed: ReadonlySet<Id>,
  parentOf: (bone: Bone) => Id | null,
): Bone[] {
  const rest = restBoneMatrices(bones);
  return bones.map((bone) => {
    if (!changed.has(bone.id)) return bone;
    const parentId = parentOf(bone);
    const parentMatrix = parentId === null ? IDENTITY : (rest.get(parentId) ?? IDENTITY);
    const values = localValuesFor(rest.get(bone.id) ?? IDENTITY, parentMatrix);
    return { ...bone, ...values, parentId };
  });
}

/**
 * Kemiği ve kanallarını siler. Çocukları silinen kemiğin ebeveynine bağlanır ve dinlenme
 * duruşundaki yerlerinde kalır.
 */
export function deleteBone(doc: KareDocument, layerId: Id, boneId: Id): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  const children = new Set(layer.bones.filter((b) => b.parentId === boneId).map((b) => b.id));
  const bones = keepRestPose(layer.bones, children, () => bone.parentId).filter(
    (b) => b.id !== boneId,
  );
  return patchDocument(doc, "Delete bone", {
    layers: withBones(doc, layerId, bones),
    animation: { ...doc.animation, bones: omitKeys(doc.animation.bones, [boneId]) },
  });
}

/**
 * Kemiği başka bir kemiğin çocuğu (veya `null` ile kök) yapar; dinlenme duruşundaki yeri
 * değişmez. Kemik kendi alt kemiğine bağlanamaz.
 */
export function reparentBone(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  parentId: Id | null,
): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  if (!canReparentBone(layer.bones, boneId, parentId)) {
    throw new Error(`Cannot attach bone ${boneId} to ${String(parentId)}`);
  }
  if (bone.parentId === parentId) return patchDocument(doc, "Change bone parent", {});
  const bones = keepRestPose(layer.bones, new Set([boneId]), () => parentId);
  return patchDocument(doc, "Change bone parent", { layers: withBones(doc, layerId, bones) });
}

export type BoneValuePatch = Partial<BoneValues>;

/**
 * Kemik değerlerini `frame` karesinde ayarlar (otomatik anahtar, katmanlardaki gibi):
 * kanalı olmayan özellik 0. karede kayıtlı değerini değiştirir, başka karede kanal açar.
 */
export function setBoneValues(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  values: BoneValuePatch,
  frame: number,
  label = "Transform bone",
  interpolation = DEFAULT_INTERPOLATION,
): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  const base = baseBoneValues(bone);

  let animation: Animation = doc.animation;
  let nextBase: Bone = bone;
  for (const [property, value] of Object.entries(values) as [AnimatableBoneProperty, number][]) {
    const current = animation.bones[boneId]?.[property];
    const keyed = autoKey(current, base[property], frame, value, interpolation);
    if (keyed) animation = withChannel(animation, { kind: "bone", boneId, property }, keyed);
    else nextBase = { ...nextBase, [property]: value };
  }

  const bones = layer.bones.map((b) => (b.id === boneId ? nextBase : b));
  return patchDocument(doc, label, {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(nextBase !== bone ? { layers: withBones(doc, layerId, bones) } : {}),
  });
}
