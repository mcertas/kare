import { channelValue, omitKeys } from "./animation";
import type {
  Animation,
  BoneLayer,
  Contour,
  KareDocument,
  Layer,
  Shape,
  VisibilityValue,
} from "./document";
import type { Id } from "./ids";
import { layerKeyFrame, locateLayer } from "./layers";

// Anahtarlanabilir görünürlük (v2.23, Moho 12 gibi): katman ya da kemik belli karelerde gizlenir.
// Değerler karışmaz: bir anahtar bir sonrakine kadar geçerlidir (switch kanalları gibi).

export const VISIBLE: VisibilityValue = "visible";
export const HIDDEN: VisibilityValue = "hidden";

/**
 * Kanaldaki görünürlük `frame` karesinde (katmanın ya da kemiğin kendi karesi). Kanal yoksa
 * `true`.
 */
export function keyedVisible(animation: Animation, id: Id, frame: number): boolean {
  const channel = animation.visibility?.[id];
  if (!channel) return true;
  return channelValue(channel, frame) !== HIDDEN;
}

/**
 * Katman `frame` (ana zaman) karesinde kendi başına görünür mü: kayıtlı `visible` ve görünürlük
 * kanalı. Üst katmanların görünürlüğü ve kemiklerin gizlemesi hesaba katılmaz (katman panelindeki
 * göz düğmesi bunu gösterir).
 */
export function layerVisibleAt(doc: KareDocument, layerId: Id, frame: number): boolean {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return false;
  if (!location.layer.visible) return false;
  return keyedVisible(doc.animation, layerId, layerKeyFrame(doc, layerId, frame));
}

/** Kemik katmanının `frame` (katmanın kendi karesi) karesinde gizli kemikleri. */
export function hiddenBones(layer: BoneLayer, animation: Animation, frame: number): Set<Id> {
  const hidden = new Set<Id>();
  if (!animation.visibility) return hidden;
  for (const bone of layer.bones) {
    if (!keyedVisible(animation, bone.id, frame)) hidden.add(bone.id);
  }
  return hidden;
}

/** Bağlama bilgisi: noktayı taşıyan kemik (katı bağlama ya da en büyük boyanmış ağırlık). */
export interface PointOwners {
  readonly pointBindings: Readonly<Record<Id, Id>>;
  readonly pointWeights: Readonly<Record<Id, Readonly<Record<Id, number>>>>;
}

/** Noktayı en çok taşıyan kemik; esnek bağlı ya da bağsız noktada `null`. */
export function pointOwner(owners: PointOwners, pointId: Id): Id | null {
  const bound = owners.pointBindings[pointId];
  if (bound !== undefined) return bound;
  const weights = owners.pointWeights[pointId];
  if (!weights) return null;
  let best: Id | null = null;
  let max = 0;
  for (const [boneId, weight] of Object.entries(weights)) {
    if (weight > max) {
      max = weight;
      best = boneId;
    }
  }
  return best;
}

/**
 * Şekil gizli kemiklerle mi gizleniyor: bütün noktaları gizli kemiklere bağlıysa. Noktalarından
 * biri başka bir kemiğe bağlı ya da bağsızsa şekil görünür kalır (ör. kol şekli dirsek kemiği
 * gizlenince kaybolmaz).
 */
export function hiddenByBones(
  contours: readonly Contour[],
  owners: PointOwners,
  hidden: ReadonlySet<Id>,
): boolean {
  if (hidden.size === 0) return false;
  let any = false;
  for (const contour of contours) {
    for (const point of contour.points) {
      const owner = pointOwner(owners, point.id);
      if (owner === null || !hidden.has(owner)) return false;
      any = true;
    }
  }
  return any;
}

/** Şeklin kayıtlı konturlarıyla `hiddenByBones`. */
export function shapeHiddenByBones(
  shape: Shape,
  owners: PointOwners,
  hidden: ReadonlySet<Id>,
): boolean {
  return hiddenByBones(shape.contours, owners, hidden);
}

/** Silinen katmanların ve kemiklerin görünürlük kanallarını çıkarır. */
export function withoutVisibility(animation: Animation, ids: Iterable<Id>): Animation {
  const all = animation.visibility;
  if (!all) return animation;
  const visibility = omitKeys(all, ids);
  if (Object.keys(visibility).length === Object.keys(all).length) return animation;
  if (Object.keys(visibility).length > 0) return { ...animation, visibility };
  const { visibility: _removed, ...rest } = animation;
  void _removed;
  return rest;
}

/** Katmanın ve kemiklerinin kimlikleri (görünürlük kanallarının sahipleri). */
export function visibilityOwners(layer: Layer): Id[] {
  return layer.type === "bone" ? [layer.id, ...layer.bones.map((b) => b.id)] : [layer.id];
}
