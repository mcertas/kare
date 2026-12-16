import type { Command } from "../command";
import { baseBoneValues, evaluateBoneValues, type BoneValues } from "../bones";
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

/** Kemiklerin bir karedeki değerleri, kemik kimliğiyle. */
export type PoseValues = Readonly<Record<Id, BoneValues>>;

/**
 * Kemiklere `frame` karesinde verilen değerleri yazar (otomatik anahtar, 0. karede kayıtlı
 * değer); yalnızca farklı özellikler yazılır, olmayan kemikler atlanır. Tek undo adımı.
 */
export function writePose(
  doc: KareDocument,
  layerId: Id,
  values: PoseValues,
  frame: number,
  label: string,
  interpolation?: string,
): Command {
  const layer = requireBoneLayer(doc, layerId);
  let next = doc;
  for (const bone of layer.bones) {
    const wanted = values[bone.id];
    if (!wanted) continue;
    const now = evaluateBoneValues(next.animation, bone, frame);
    const patch = Object.fromEntries(
      PROPERTIES.filter((p) => Math.abs(wanted[p] - now[p]) > 1e-9).map((p) => [p, wanted[p]]),
    );
    if (Object.keys(patch).length === 0) continue;
    next = setBoneValues(next, layerId, bone.id, patch, frame, label, interpolation).apply(next);
  }
  return patchDocument(doc, label, {
    ...(next.layers !== doc.layers ? { layers: next.layers } : {}),
    ...(next.animation !== doc.animation ? { animation: next.animation } : {}),
  });
}

/** Kemikleri bu karede kurulum pozuna döndürür (`boneIds` verilmezse hepsini). */
export function resetBones(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  boneIds?: ReadonlySet<Id>,
  interpolation?: string,
): Command {
  const layer = requireBoneLayer(doc, layerId);
  const values = Object.fromEntries(
    layer.bones
      .filter((b) => !boneIds || boneIds.has(b.id))
      .map((b) => [b.id, baseBoneValues(b)] as const),
  );
  const label = boneIds?.size === 1 ? "Reset bone" : "Reset pose";
  return writePose(doc, layerId, values, frame, label, interpolation);
}

/** Addaki yan sözcükleri; büyük/küçük harf korunur ("Left Arm" ↔ "Right Arm", "arm_L" ↔ "arm_R"). */
const SIDES: readonly (readonly [string, string])[] = [
  ["left", "right"],
  ["Left", "Right"],
  ["LEFT", "RIGHT"],
  ["l", "r"],
  ["L", "R"],
];

/** Öteki yandaki kemiğin adı; addan yan anlaşılmıyorsa `null`. */
export function mirroredName(name: string): string | null {
  for (const [a, b] of SIDES) {
    // Tek harf yalnızca ayrı bir parçaysa yandır (arm_L, L arm, arm.L; "Leg" değil).
    const edge = a.length === 1 ? "[\\s._-]" : "[^a-zA-Z]";
    const tail = a.length === 1 ? edge : a === a.toUpperCase() ? "[^A-Z]" : "[^a-z]";
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const head = a.length === 1 || a === a.toLowerCase() ? edge : "[^A-Z]";
      const match = new RegExp(`(^|${head})${from}(?=$|${tail})`).exec(name);
      if (!match) continue;
      const start = match.index + (match[1]?.length ?? 0);
      return name.slice(0, start) + to + name.slice(start + from.length);
    }
  }
  return null;
}

/**
 * Pozun aynadaki hali (yürüyüşün öteki adımı): adından yanı anlaşılan kemikler eşlerinin
 * hareketini, ötekiler kendi hareketini alır; dönüşler ve yana kaymalar ters çevrilir. Hareket
 * kurulum pozundan farktır; boy ve ölçek oran olarak taşınır.
 */
export function mirrorPose(layer: BoneLayer, pose: PoseValues): PoseValues {
  const byName = new Map(layer.bones.map((b) => [b.name, b]));
  return Object.fromEntries(
    layer.bones.flatMap((bone) => {
      const partner = byName.get(mirroredName(bone.name) ?? "") ?? bone;
      const source = pose[partner.id];
      if (!source) return [];
      const root = bone.parentId === null;
      const dx = source.x - partner.x;
      const dy = source.y - partner.y;
      const ratio = (value: number, rest: number) => (rest === 0 ? 1 : value / rest);
      const values: BoneValues = {
        // Kök kemik sayfada yatay aynalanır; çocukta ekseni boyunca kayma aynı, yana kayma ters.
        x: bone.x + (root ? -dx : dx),
        y: bone.y + (root ? dy : -dy),
        angle: bone.angle - (source.angle - partner.angle),
        length: bone.length * ratio(source.length, partner.length),
        scale: bone.scale * ratio(source.scale, partner.scale),
      };
      return [[bone.id, values] as const];
    }),
  );
}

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
  const command = writePose(doc, layerId, pose.bones, frame, "Apply pose", interpolation);
  return { ...command, label: `Apply pose "${pose.name}"` };
}
