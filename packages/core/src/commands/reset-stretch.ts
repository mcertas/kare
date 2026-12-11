import { invert, transformPoint, type Vec2 } from "@kare/geometry";
import { boneEnds } from "../bones";
import type { Command } from "../command";
import { boneChain, canTargetBone } from "../constraints";
import type { KareDocument } from "../document";
import type { Id } from "../ids";
import { findLayer } from "../layers";
import type { ResolvedBone } from "../scene-types";
import { patchDocument } from "./animation";
import { setBoneValues } from "./bones";

// Esnemeyi sıfırla (v2.27): esnetilmiş ya da basılmış kemik bu karede kurulum boyuna döner.

const EPSILON = 1e-6;

/**
 * Kemiğin bu karedeki esnemesini sıfırlar; açısı ve konumu kalır, çizim ilk haline döner.
 * - Scale Bone ile değişen boy: kemiğin boyu kurulum boyuna döner (0'dan sonra anahtar).
 * - IK hedefiyle esneme/basılma (Stretch to reach): hedef kemik, zincirin esnemesiz boyu kadar
 *   uzağa, aynı doğrultuda taşınır (anahtar); sonraki karelerde hedef yine tutulup çekilebilir.
 * `resolved` kemik katmanının bu karedeki çözülmüş kemikleridir (katman koordinatında).
 * Esneme yoksa ya da kemik bulunamazsa `null`. Tek geri alma adımı.
 */
export function resetBoneStretch(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  resolved: readonly ResolvedBone[],
  frame: number,
  interpolation?: string,
): Command | null {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") return null;
  const bone = layer.bones.find((b) => b.id === boneId);
  const now = resolved.find((b) => b.id === boneId);
  if (!bone || !now || bone.pin) return null;
  const label = "Reset stretch";
  const set = (d: KareDocument, id: Id, values: { x?: number; y?: number; length?: number }) =>
    setBoneValues(d, layerId, id, values, frame, label, interpolation).apply(d);

  let next = doc;
  // 1) Kemiğin kendi (Scale Bone) boyu.
  if (Math.abs(now.ownValues.length - bone.length) > EPSILON) {
    next = set(next, boneId, { length: bone.length });
  }

  // 2) IK hedefiyle esneme: hedefi esnemesiz boy kadar uzağa taşı.
  const target = bone.constraints?.target;
  if (target?.stretch && canTargetBone(layer.bones, boneId, target.boneId, target.chain)) {
    const chain = boneChain(layer.bones, boneId, target.chain);
    const top = resolved.find((b) => b.id === chain[chain.length - 1]);
    const goalBone = resolved.find((b) => b.id === target.boneId);
    const goalStored = layer.bones.find((b) => b.id === target.boneId);
    if (top && goalBone && goalStored) {
      const root = boneEnds(top.matrix, 0).origin;
      const goal = boneEnds(goalBone.matrix, 0).origin;
      // Zincirin esnemesiz boyu: her kemiğin kendi boyu (1. adımdan sonra kurulum boyu).
      const length = chain.reduce((sum, id) => {
        if (id === boneId) return sum + bone.length;
        return sum + (resolved.find((b) => b.id === id)?.ownValues.length ?? 0);
      }, 0);
      const distance = Math.hypot(goal.x - root.x, goal.y - root.y);
      if (length > EPSILON && distance > EPSILON && Math.abs(distance - length) > EPSILON) {
        const want: Vec2 = {
          x: root.x + ((goal.x - root.x) * length) / distance,
          y: root.y + ((goal.y - root.y) * length) / distance,
        };
        // Hedefin ebeveyn koordinatına çevir; kısıtların katkısı yazılan değere eklenmez.
        const parent = resolved.find((b) => b.id === goalStored.parentId);
        const inverse = parent ? invert(parent.matrix) : null;
        const local = parent && inverse ? transformPoint(inverse, want) : want;
        next = set(next, target.boneId, {
          x: local.x - (goalBone.values.x - goalBone.ownValues.x),
          y: local.y - (goalBone.values.y - goalBone.ownValues.y),
        });
      }
    }
  }

  if (next === doc) return null;
  return patchDocument(doc, label, { animation: next.animation, layers: next.layers });
}
