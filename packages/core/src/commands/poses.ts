import type { Command } from "../command";
import { evaluateBoneValues, type BoneValues } from "../bones";
import type { AnimatableBoneProperty, BoneLayer, SavedPose, KareDocument } from "../document";
import { createId, type Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";
import { setBoneValues } from "./bones";

// Poz kütüphanesi: kemik katmanının o karedeki duruşu adıyla saklanır; sonra herhangi bir
// kareye anahtar olarak yazılır.

function requireBoneLayer(doc: KareDocument, layerId: Id): BoneLayer {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  return layer;
}

function withPoses(doc: KareDocument, layerId: Id, label: string, poses: readonly SavedPose[]) {
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) => {
      if (l.type !== "bone") return l;
      const { poses: _old, ...rest } = l;
      void _old;
      return poses.length > 0 ? { ...l, poses } : rest;
    }),
  });
}

/** Kemiklerin verilen değerleriyle yeni poz kaydeder (listenin sonuna). */
export function savePose(
  doc: KareDocument,
  layerId: Id,
  name: string,
  bones: Readonly<Record<Id, BoneValues>>,
): { command: Command; poseId: Id } {
  const layer = requireBoneLayer(doc, layerId);
  const pose: SavedPose = { id: createId("pose"), name, bones };
  return {
    command: withPoses(doc, layerId, "Save pose", [...(layer.poses ?? []), pose]),
    poseId: pose.id,
  };
}

export function renamePose(doc: KareDocument, layerId: Id, poseId: Id, name: string): Command {
  const layer = requireBoneLayer(doc, layerId);
  return withPoses(
    doc,
    layerId,
    "Rename pose",
    (layer.poses ?? []).map((p) => (p.id === poseId ? { ...p, name } : p)),
  );
}

export function deletePose(doc: KareDocument, layerId: Id, poseId: Id): Command {
  const layer = requireBoneLayer(doc, layerId);
  return withPoses(
    doc,
    layerId,
    "Delete pose",
    (layer.poses ?? []).filter((p) => p.id !== poseId),
  );
}

const PROPERTIES: readonly AnimatableBoneProperty[] = ["x", "y", "angle", "length", "scale"];

/**
 * Pozu `frame` karesine uygular (otomatik anahtar, 0. karede kayıtlı değer): pozdaki her
 * kemiğin o karedeki değerinden farklı özellikleri yazılır. Silinmiş kemikler atlanır. Tek
 * undo adımı.
 */
export function applyPose(
  doc: KareDocument,
  layerId: Id,
  poseId: Id,
  frame: number,
  interpolation?: string,
): Command {
  const layer = requireBoneLayer(doc, layerId);
  const pose = layer.poses?.find((p) => p.id === poseId);
  if (!pose) throw new Error(`Pose not found: ${poseId}`);
  let next = doc;
  for (const bone of layer.bones) {
    const values = pose.bones[bone.id];
    if (!values) continue;
    const now = evaluateBoneValues(next.animation, bone, frame);
    const patch = Object.fromEntries(
      PROPERTIES.filter((p) => Math.abs(values[p] - now[p]) > 1e-9).map((p) => [p, values[p]]),
    );
    if (Object.keys(patch).length === 0) continue;
    next = setBoneValues(next, layerId, bone.id, patch, frame, "Apply pose", interpolation).apply(
      next,
    );
  }
  return patchDocument(doc, `Apply pose "${pose.name}"`, {
    ...(next.layers !== doc.layers ? { layers: next.layers } : {}),
    ...(next.animation !== doc.animation ? { animation: next.animation } : {}),
  });
}
