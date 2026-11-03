import { IDENTITY, multiply, projectOnSegment, transformPoint, type Mat2D } from "@kare/geometry";
import { autoKey, evaluateLayerProperties, omitKeys, withChannel } from "../animation";
import {
  baseBoneValues,
  boneEnds,
  canReparentBone,
  localValuesFor,
  restBoneMatrices,
  type BoneValues,
} from "../bones";
import type { Command } from "../command";
import type { AnimatableBoneProperty, Animation, Bone, BoneLayer, KareDocument } from "../document";
import type { Id } from "../ids";
import { DEFAULT_INTERPOLATION } from "../interpolation";
import { findLayer, layerMatrix, locateLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";
import type { DropPosition } from "./layers";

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
  // Bu kemiğe bağlı katman ve noktalar serbest kalır.
  const unbound = (bindings: Readonly<Record<Id, Id>> | undefined) =>
    Object.fromEntries(Object.entries(bindings ?? {}).filter(([, b]) => b !== boneId));
  return patchDocument(doc, "Delete bone", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "bone"
        ? {
            ...l,
            bones,
            layerBindings: unbound(l.layerBindings),
            pointBindings: unbound(l.pointBindings),
          }
        : l,
    ),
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

/** Katmanın en yakın üst kemik katmanı (bağlanabileceği iskelet); yoksa `null`. */
export function rigOf(doc: KareDocument, layerId: Id): BoneLayer | null {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return null;
  for (let i = location.ancestors.length - 1; i >= 0; i--) {
    const ancestor = location.ancestors[i];
    if (ancestor?.type === "bone") return ancestor;
  }
  return null;
}

function editBindings(
  doc: KareDocument,
  rigId: Id,
  label: string,
  key: "layerBindings" | "pointBindings",
  ids: Iterable<Id>,
  boneId: Id | null,
): Command {
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, rigId, (l) => {
      if (l.type !== "bone") return l;
      const targets = new Set(ids);
      const kept = Object.entries(l[key] ?? {}).filter(([id]) => !targets.has(id));
      const added = boneId === null ? [] : [...targets].map((id) => [id, boneId] as const);
      return { ...l, [key]: Object.fromEntries([...kept, ...added]) };
    }),
  });
}

function requireRig(doc: KareDocument, layerId: Id, boneId: Id | null): BoneLayer {
  const rig = rigOf(doc, layerId);
  if (!rig) throw new Error(`Layer is not inside a bone layer: ${layerId}`);
  if (boneId !== null) requireBone(rig, boneId);
  return rig;
}

/** Katmanı bütün olarak kemiğe bağlar (`null`: bağı kaldırır). */
export function bindLayer(doc: KareDocument, layerId: Id, boneId: Id | null): Command {
  const rig = requireRig(doc, layerId, boneId);
  const label = boneId === null ? "Unbind layer" : "Bind layer";
  return editBindings(doc, rig.id, label, "layerBindings", [layerId], boneId);
}

/** Vektör katmanındaki noktaları kemiğe bağlar (`null`: bağı kaldırır). */
export function bindPoints(
  doc: KareDocument,
  layerId: Id,
  pointIds: Iterable<Id>,
  boneId: Id | null,
): Command {
  const rig = requireRig(doc, layerId, boneId);
  const label = boneId === null ? "Unbind points" : "Bind points";
  return editBindings(doc, rig.id, label, "pointBindings", pointIds, boneId);
}

/**
 * Katmandan kemik katmanı koordinatına, dinlenme duruşunda (kanalsız kayıtlı dönüşümlerle):
 * aradaki katmanların dönüşümleri ve katmanın kendisininki.
 */
function restMatrixInRig(doc: KareDocument, rigId: Id, layerId: Id): Mat2D {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return IDENTITY;
  const start = location.ancestors.findIndex((a) => a.id === rigId);
  const chain = [...location.ancestors.slice(start + 1), location.layer];
  return chain.reduce(
    (m, l) => multiply(m, layerMatrix(evaluateLayerProperties(doc.animation, l, 0).transform)),
    IDENTITY,
  );
}

/**
 * Katmanın bütün noktalarını, dinlenme duruşunda en yakın görünür kemiğe bağlar. Kemik
 * yoksa ya da katman vektör değilse boş komut döner.
 */
export function autoBindPoints(doc: KareDocument, layerId: Id): Command {
  const layer = findLayer(doc, layerId);
  const rig = rigOf(doc, layerId);
  if (layer?.type !== "vector" || !rig || rig.bones.length === 0) {
    return patchDocument(doc, "Bind points", {});
  }
  const toRig = restMatrixInRig(doc, rig.id, layerId);
  const rest = restBoneMatrices(rig.bones);
  const segments = rig.bones.map((bone) => ({
    id: bone.id,
    // Dinlenme matrisi kemiğin ölçeğini içerir; uç, boy kadar ileride.
    ...boneEnds(rest.get(bone.id) ?? IDENTITY, bone.length),
  }));
  const bindings: Record<Id, Id> = { ...rig.pointBindings };
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const p = transformPoint(toRig, point);
        let best: { id: Id; distance: number } | null = null;
        for (const seg of segments) {
          const d = projectOnSegment(p, seg.origin, seg.tip).distance;
          if (!best || d < best.distance) best = { id: seg.id, distance: d };
        }
        if (best) bindings[point.id] = best.id;
      }
    }
  }
  return patchDocument(doc, "Bind points", {
    layers: mapLayer(doc.layers, rig.id, (l) =>
      l.type === "bone" ? { ...l, pointBindings: bindings } : l,
    ),
  });
}

/**
 * Kemiği listede `targetId` kemiğinin üstüne/altına (aynı ebeveynin çocuğu olarak) ya da
 * içine (onun çocuğu olarak) taşır. Kemik dinlenme duruşunda yerinde kalır.
 */
export function canMoveBone(
  bones: readonly Bone[],
  boneId: Id,
  targetId: Id,
  position: DropPosition,
): boolean {
  const target = bones.find((b) => b.id === targetId);
  if (!target || boneId === targetId) return false;
  const parentId = position === "into" ? target.id : target.parentId;
  return canReparentBone(bones, boneId, parentId);
}

export function moveBone(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  targetId: Id,
  position: DropPosition,
): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  const target = requireBone(layer, targetId);
  if (!canMoveBone(layer.bones, boneId, targetId, position)) {
    throw new Error(`Cannot move bone ${boneId} ${position} ${targetId}`);
  }
  const parentId = position === "into" ? target.id : target.parentId;
  const reparented =
    parentId === bone.parentId
      ? layer.bones
      : keepRestPose(layer.bones, new Set([boneId]), () => parentId);
  const moved = reparented.find((b) => b.id === boneId) ?? bone;
  const without = reparented.filter((b) => b.id !== boneId);
  // Listede kardeşler dizideki sırayla görünür: üstüne = hedeften önce, altına = sonra.
  const targetIndex = without.findIndex((b) => b.id === targetId);
  const index = position === "into" ? without.length : targetIndex + (position === "below" ? 1 : 0);
  const bones = [...without.slice(0, index), moved, ...without.slice(index)];
  return patchDocument(doc, "Move bone in list", { layers: withBones(doc, layerId, bones) });
}
