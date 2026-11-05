import { autoKey, withChannel } from "../animation";
import { canReparentBone, evaluateBoneValues, localValuesFor, solveBones } from "../bones";
import type { Command } from "../command";
import type { AnimatableBoneProperty, BoneLayer, KareDocument } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { activeBoneSet, bonesAtFrame } from "../scene";
import { patchDocument } from "./animation";
import { reparentBone, setBoneValues } from "./bones";
import { IDENTITY } from "@kare/geometry";

// Zamanla değişen kemik ayarları (v1.7): canlandırılmış ebeveyn ve etkin kemik seti.

/** Ebeveyn ve set kanalları karışmaz: anahtar bir sonrakine kadar geçerlidir. */
const STEP = "step";

function requireBoneLayer(doc: KareDocument, layerId: Id): BoneLayer {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  return layer;
}

const PROPERTIES: readonly AnimatableBoneProperty[] = ["x", "y", "angle", "scale"];

/**
 * Kemiğin ebeveynini `frame` karesinden itibaren değiştirir (el topu kavrar). 0. karede kayıtlı
 * ebeveyn değişir (`reparentBone`). Diğer karelerde ebeveyn kanalına anahtar yazılır ve kemik
 * yerinden oynamasın diye konumu, açısı ve ölçeği yeni ebeveynine göre o kareye anahtarlanır;
 * bir önceki karedeki değerleri de anahtarlanır ki öncesi değişmesin. Tek undo adımı.
 */
export function setBoneParentAt(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  parentId: Id | null,
  frame: number,
  interpolation?: string,
): Command {
  if (frame === 0) return reparentBone(doc, layerId, boneId, parentId);
  const layer = requireBoneLayer(doc, layerId);
  const atFrame = bonesAtFrame(layer.bones, doc.animation, frame);
  const bone = atFrame.find((b) => b.id === boneId);
  if (!bone) throw new Error(`Bone not found: ${boneId}`);
  if (!canReparentBone(atFrame, boneId, parentId)) {
    throw new Error(`Cannot attach bone ${boneId} to ${String(parentId)}`);
  }
  if (bone.parentId === parentId) return patchDocument(doc, "Change bone parent", {});

  // Kemiğin ve yeni ebeveynin bu karedeki matrisleri (kemiklerin kendi değerleriyle).
  const matrices = solveBones(atFrame, (b) => evaluateBoneValues(doc.animation, b, frame));
  const target = matrices.get(boneId) ?? IDENTITY;
  const parentMatrix = parentId === null ? IDENTITY : (matrices.get(parentId) ?? IDENTITY);
  const local = localValuesFor(target, parentMatrix);
  const stored = layer.bones.find((b) => b.id === boneId);
  const before = stored && evaluateBoneValues(doc.animation, stored, frame - 1);

  let next = doc;
  if (before) {
    next = setBoneValues(
      next,
      layerId,
      boneId,
      Object.fromEntries(PROPERTIES.map((p) => [p, before[p]])),
      frame - 1,
      "Hold bone",
      interpolation,
    ).apply(next);
  }
  next = setBoneValues(
    next,
    layerId,
    boneId,
    Object.fromEntries(PROPERTIES.map((p) => [p, local[p as keyof typeof local]])),
    frame,
    "Change bone parent",
    interpolation,
  ).apply(next);
  const channel = autoKey(
    next.animation.boneParents?.[boneId],
    stored?.parentId ?? "",
    frame,
    parentId ?? "",
    STEP,
  );
  const animation = withChannel(next.animation, { kind: "parent", boneId }, channel ?? undefined);
  return patchDocument(doc, "Change bone parent", {
    ...(next.layers !== doc.layers ? { layers: next.layers } : {}),
    animation,
  });
}

/**
 * Kemik katmanının etkin setini `frame` karesinden itibaren değiştirir (0. karede kayıtlı
 * set). Kanal, kemik katmanının switch kanalıdır.
 */
export function setActiveBoneSet(
  doc: KareDocument,
  layerId: Id,
  set: string,
  frame: number,
): Command {
  const layer = requireBoneLayer(doc, layerId);
  const base = activeBoneSet(layer, { ...doc.animation, switches: {} }, 0) ?? set;
  const keyed = autoKey(doc.animation.switches[layerId], base, frame, set, STEP);
  if (keyed) {
    return patchDocument(doc, "Change bone set", {
      animation: withChannel(doc.animation, { kind: "switch", layerId }, keyed),
    });
  }
  return patchDocument(doc, "Change bone set", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "bone" ? { ...l, activeSet: set } : l,
    ),
  });
}
