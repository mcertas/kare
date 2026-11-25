import type { Vec2 } from "@kare/geometry";
import { channelValue } from "./animation";
import { evaluateBoneValues, type BoneValues } from "./bones";
import type {
  Action,
  ActionClip,
  ActionDriver,
  BoneChannelProperty,
  AnimatableLayerProperty,
  Bone,
  Channel,
  KareDocument,
  Layer,
} from "./document";
import type { Id } from "./ids";
import { isContainer, layerTimeMap } from "./layers";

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

/** Kemik ve bulunduğu kemik katmanı. */
export interface OwnedBone {
  readonly bone: Bone;
  readonly layerId: Id;
}

/** Katman ağacındaki tüm kemikler (kemik katmanlarıyla), kimliğe göre. */
export function bonesWithOwners(
  layers: readonly Layer[],
  out = new Map<Id, OwnedBone>(),
): Map<Id, OwnedBone> {
  for (const layer of layers) {
    if (layer.type === "bone") {
      for (const bone of layer.bones) out.set(bone.id, { bone, layerId: layer.id });
    }
    if (isContainer(layer)) bonesWithOwners(layer.children, out);
  }
  return out;
}

/**
 * Sürücü kemiğin `frame` (ana zaman) karesindeki açısı. Kemik, kemik katmanının kendi zamanında
 * (Time bölümü: kaydırma, hız) çizilir; sürücü de o karede okunur.
 */
export function driverAngle(doc: KareDocument, owned: OwnedBone, frame: number): number {
  const local = layerTimeMap(doc, owned.layerId).toLocal(frame);
  return evaluateBoneValues(doc.animation, owned.bone, local).angle;
}

/**
 * `frame` karesinde etkisi olan aksiyonlar (0. karesinde olanlar etkisiz olduğu için
 * atlanır): sürücü kemiği olan smart bone aksiyonları ve zaman çizelgesindeki klipler.
 * Sürücüsü olmayan ya da sürücü kemiği bulunamayan aksiyon yalnızca klip olarak oynar.
 */
export function activeActions(doc: KareDocument, frame: number): ActiveAction[] {
  if (doc.actions.length === 0) return [];
  const bones = bonesWithOwners(doc.layers);
  const out: ActiveAction[] = [];
  for (const action of doc.actions) {
    const driver = action.driver;
    const owned = driver && bones.get(driver.boneId);
    if (!driver || !owned) continue;
    const angle = driverAngle(doc, owned, frame);
    const at = actionFrame(driver, angle, action.duration);
    if (at > 0) out.push({ action, frame: at });
  }
  // Zaman çizelgesindeki klipler: aksiyon karesi klibin kendi zamanından.
  for (const clip of doc.clips ?? []) {
    const action = doc.actions.find((a) => a.id === clip.actionId);
    const at = action && clipFrame(clip, action.duration, frame);
    if (action && at !== null && at !== undefined && at > 0) out.push({ action, frame: at });
  }
  return out;
}

/** Klibin ana zaman çizelgesindeki son karesi. */
export function clipEnd(clip: ActionClip, duration: number): number {
  return clip.start + (duration * clip.repeat) / clip.speed;
}

/**
 * Klibin `frame` karesinde oynattığı aksiyon karesi; klip dışında `null`. Tekrarlar arasında
 * aksiyonun son karesinden ilk karesine geçilir (döngü için aksiyonun ilk ve son pozu aynı
 * olmalıdır).
 */
export function clipFrame(clip: ActionClip, duration: number, frame: number): number | null {
  if (duration <= 0) return null;
  const local = (frame - clip.start) * clip.speed;
  const total = duration * clip.repeat;
  if (local < 0 || local > total + 1e-9) return null;
  const at = local % duration;
  return at === 0 && local > 0 ? duration : at;
}

/** Kanalın `frame` karesindeki değerinin 0. kareye göre farkı. */
function delta(channel: Channel<number> | undefined, frame: number, seed: string): number {
  if (!channel) return 0;
  // Tohum, aksiyon düzenlenirken kanalın kullandığıyla aynı (Noise aynı görünsün).
  const now = channelValue(channel, frame, seed);
  const start = channelValue(channel, 0, seed);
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
    for (const property of Object.keys(channels) as BoneChannelProperty[]) {
      // Yol konumu (v2.15) aksiyonla eklenmez.
      if (property === "path") continue;
      next[property] += delta(channels[property], frame, `bone:${boneId}:${property}`);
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
      out[property] =
        (out[property] ?? 0) + delta(channels[property], frame, `layer:${layerId}:${property}`);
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
    const now = channel && channelValue(channel, frame, `point:${pointId}`);
    const start = channel && channelValue(channel, 0, `point:${pointId}`);
    if (!now || !start) continue;
    x += now.x - start.x;
    y += now.y - start.y;
    found = true;
  }
  return found ? { x, y } : null;
}
