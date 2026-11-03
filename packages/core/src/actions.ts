import type { Vec2 } from "@kare/geometry";
import { channelValue } from "./animation";
import { evaluateBoneValues, type BoneValues } from "./bones";
import type {
  Action,
  ActionDriver,
  AnimatableBoneProperty,
  AnimatableLayerProperty,
  Bone,
  Channel,
  KareDocument,
  Layer,
} from "./document";
import type { Id } from "./ids";

// Aksiyonlar (smart bones). Sürücü kemiğin açısı aksiyonun bir karesini seçer; aksiyonun o
// karedeki değerlerinin 0. kareye göre farkı ana animasyonun üstüne eklenir (toplamalı
// karışım). Sürücü açıyı ana kanallardan (aksiyonlar ve kısıtlar uygulanmadan) okur; böylece
// aksiyonlar birbirini ya da kendi sürücüsünü sürükleyemez, döngü olmaz.

/** Bir karede etkin aksiyon ve uygulanacak (ara değer olabilen) aksiyon karesi. */
export interface ActiveAction {
  readonly action: Action;
  readonly frame: number;
}

/** Sürücü açısına karşılık gelen aksiyon karesi: aralıkta doğrusal, dışında uçlarda. */
export function actionFrame(driver: ActionDriver, angle: number, duration: number): number {
  if (driver.to === driver.from) return 0;
  const t = (angle - driver.from) / (driver.to - driver.from);
  return Math.min(1, Math.max(0, t)) * duration;
}

/** Bir kemik katmanı ağacındaki tüm kemikler, kimliğe göre. */
function allBones(layers: readonly Layer[], out = new Map<Id, Bone>()): Map<Id, Bone> {
  for (const layer of layers) {
    if (layer.type === "bone") for (const bone of layer.bones) out.set(bone.id, bone);
    if (layer.type === "bone" || layer.type === "group" || layer.type === "switch") {
      allBones(layer.children, out);
    }
  }
  return out;
}

/**
 * `frame` karesinde etkisi olan aksiyonlar (0. karesinde olanlar etkisiz olduğu için
 * atlanır). Sürücüsü olmayan ya da sürücü kemiği bulunamayan aksiyon etkisizdir.
 */
export function activeActions(doc: KareDocument, frame: number): ActiveAction[] {
  if (doc.actions.length === 0) return [];
  const bones = allBones(doc.layers);
  const out: ActiveAction[] = [];
  for (const action of doc.actions) {
    const driver = action.driver;
    const bone = driver && bones.get(driver.boneId);
    if (!driver || !bone) continue;
    const angle = evaluateBoneValues(doc.animation, bone, frame).angle;
    const at = actionFrame(driver, angle, action.duration);
    if (at > 0) out.push({ action, frame: at });
  }
  return out;
}

/** Kanalın `frame` karesindeki değerinin 0. kareye göre farkı. */
function delta(channel: Channel<number> | undefined, frame: number): number {
  if (!channel) return 0;
  const now = channelValue(channel, frame);
  const start = channelValue(channel, 0);
  return now === undefined || start === undefined ? 0 : now - start;
}

/** Kemik değerlerine aksiyon farklarını ekler. Kemik kendi sürdüğü aksiyondan etkilenmez. */
export function applyBoneActions(
  actives: readonly ActiveAction[],
  boneId: Id,
  values: BoneValues,
): BoneValues {
  let out = values;
  for (const { action, frame } of actives) {
    if (action.driver?.boneId === boneId) continue;
    const channels = action.animation.bones[boneId];
    if (!channels) continue;
    const next = { ...out };
    for (const property of Object.keys(channels) as AnimatableBoneProperty[]) {
      next[property] += delta(channels[property], frame);
    }
    out = next;
  }
  return out;
}

/** Katman özelliklerine eklenecek aksiyon farkları (özellik yoksa 0). */
export function layerActionDeltas(
  actives: readonly ActiveAction[],
  layerId: Id,
): Partial<Record<AnimatableLayerProperty, number>> {
  const out: Partial<Record<AnimatableLayerProperty, number>> = {};
  for (const { action, frame } of actives) {
    const channels = action.animation.layers[layerId];
    if (!channels) continue;
    for (const property of Object.keys(channels) as AnimatableLayerProperty[]) {
      out[property] = (out[property] ?? 0) + delta(channels[property], frame);
    }
  }
  return out;
}

/** Noktanın konumuna eklenecek aksiyon farkı; aksiyon noktayı etkilemiyorsa `null`. */
export function pointActionDelta(actives: readonly ActiveAction[], pointId: Id): Vec2 | null {
  let x = 0;
  let y = 0;
  let found = false;
  for (const { action, frame } of actives) {
    const channel = action.animation.points[pointId];
    const now = channel && channelValue(channel, frame);
    const start = channel && channelValue(channel, 0);
    if (!now || !start) continue;
    x += now.x - start.x;
    y += now.y - start.y;
    found = true;
  }
  return found ? { x, y } : null;
}
