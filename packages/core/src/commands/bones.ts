import { IDENTITY, multiply, projectOnSegment, transformPoint, type Mat2D } from "@kare/geometry";
import { withoutVisibility } from "../visibility";
import {
  autoKey,
  evaluateLayerProperties,
  omitKeys,
  withoutBoneParents,
  withChannel,
} from "../animation";
import {
  baseBoneValues,
  boneEnds,
  canReparentBone,
  localValuesFor,
  restBoneMatrices,
  type BoneValues,
} from "../bones";
import type { Command } from "../command";
import { canTargetBone, canTransformBone } from "../constraints";
import type {
  AnimatableBoneProperty,
  Animation,
  Bone,
  BoneConstraints,
  BoneLayer,
  KareDocument,
  Layer,
} from "../document";
import type { Id } from "../ids";
import { DEFAULT_INTERPOLATION } from "../interpolation";
import {
  findLayer,
  isContainer,
  layerMatrix,
  layerPointIds,
  locateLayer,
  mapLayer,
} from "../layers";
import { patchDocument } from "./animation";
import type { BoneWeights } from "../weights";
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

export type BonePatch = Partial<
  Pick<
    Bone,
    "name" | "color" | "hidden" | "strength" | "pin" | "squash" | "length" | "set" | "delay"
  >
>;

/** Ad, renk, görünürlük, etki alanı gibi canlandırılmayan özellikleri değiştirir. */
export function updateBone(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  patch: BonePatch,
  label = "Edit bone",
): Command {
  const layer = boneLayer(doc, layerId);
  requireBone(layer, boneId);
  const bones = layer.bones.map((b) => {
    if (b.id !== boneId) return b;
    // `undefined` değer alanı kaldırır (ör. pin ya da esnemeyi kapatmak).
    const next = Object.entries({ ...b, ...patch }).filter(([, v]) => v !== undefined);
    return Object.fromEntries(next) as unknown as Bone;
  });
  return patchDocument(doc, label, { layers: withBones(doc, layerId, bones) });
}

/** Pin kemiğin varsayılan etki alanı (kemik biriminde). */
export const PIN_STRENGTH = 40;

/**
 * Kemiği pine çevirir (boy 0) ya da normal kemiğe döndürür (`length` boyunda). Pinin etki
 * alanı boyla orantılı olamayacağı için sabit bir değere ayarlanır.
 */
export function setBonePin(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  pin: boolean,
  length = 100,
): Command {
  const bone = requireBone(boneLayer(doc, layerId), boneId);
  return updateBone(
    doc,
    layerId,
    boneId,
    pin
      ? { pin: true, length: 0, strength: Math.max(bone.strength, PIN_STRENGTH) }
      : { pin: undefined, length },
    pin ? "Make pin bone" : "Make normal bone",
  );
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
  // Silinen kemiğe başvuran kısıtlar (takip, IK hedefi) kalkar.
  const bones = keepRestPose(layer.bones, children, () => bone.parentId)
    .filter((b) => b.id !== boneId)
    .map((b) => {
      if (!b.constraints) return b;
      const cleaned = cleanConstraints(b.constraints, (id) => id !== boneId);
      return cleaned === b.constraints ? b : withConstraints(b, cleaned);
    });
  // Bu kemiğe bağlı katman ve noktalar serbest kalır; ağırlıklardan kemik çıkar.
  const unbound = (bindings: Readonly<Record<Id, Id>> | undefined) =>
    Object.fromEntries(Object.entries(bindings ?? {}).filter(([, b]) => b !== boneId));
  // Yalnızca bu kemiğe esnek bağlı katmanın bağı kalkar (`null` tüm kemikler demektir).
  const flexi = Object.entries(layer.flexiBindings ?? {}).flatMap(([target, ids]) => {
    if (ids === null) return [[target, null] as [Id, readonly Id[] | null]];
    const kept = ids.filter((b) => b !== boneId);
    return kept.length > 0 ? [[target, kept] as [Id, readonly Id[] | null]] : [];
  });
  const weights = Object.entries(layer.pointWeights ?? {}).map(
    ([target, w]) => [target, omitKeys(w, [boneId])] as const,
  );
  return patchDocument(doc, "Delete bone", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "bone"
        ? {
            ...l,
            bones,
            layerBindings: unbound(l.layerBindings),
            pointBindings: unbound(l.pointBindings),
            flexiBindings: Object.fromEntries(flexi),
            pointWeights: Object.fromEntries(weights),
          }
        : l,
    ),
    // Canlandırılmış ebeveyni silinen kemik, silinenin ebeveynine geçer.
    animation: withoutVisibility(
      withoutBoneParents(
        { ...doc.animation, bones: omitKeys(doc.animation.bones, [boneId]) },
        new Set([boneId]),
        () => bone.parentId,
      ),
      [boneId],
    ),
    // Aksiyonlardan kemiğin kanalları çıkar; bu kemiğin sürdüğü aksiyon sürücüsüz kalır.
    actions: doc.actions.map((action) => ({
      ...action,
      animation: { ...action.animation, bones: omitKeys(action.animation.bones, [boneId]) },
      driver: action.driver?.boneId === boneId ? null : action.driver,
    })),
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

/** Kısıtları, var olmayan kemiğe başvuran ve boş kalan kısımları atarak sadeleştirir. */
function cleanConstraints(
  constraints: BoneConstraints | undefined,
  exists: (id: Id) => boolean,
): BoneConstraints | undefined {
  if (!constraints) return undefined;
  const { minAngle, maxAngle, follow, target, transform, path } = constraints;
  const out: BoneConstraints = {
    ...(minAngle !== undefined ? { minAngle } : {}),
    ...(maxAngle !== undefined ? { maxAngle } : {}),
    ...(follow && exists(follow.boneId) ? { follow } : {}),
    ...(target && exists(target.boneId) ? { target } : {}),
    ...(transform && exists(transform.boneId) ? { transform } : {}),
    ...(path ? { path } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/** `constraints` alanı yoksa kemikten çıkarılır (dosyada boş nesne kalmasın). */
function withConstraints(bone: Bone, constraints: BoneConstraints | undefined): Bone {
  if (constraints) return { ...bone, constraints };
  const { constraints: removed, ...rest } = bone;
  void removed;
  return rest;
}

/**
 * Kemiğin kısıtlarını değiştirir (`undefined`: hepsini kaldırır). Açı sınırında en küçük en
 * büyükten büyük olamaz; takip edilen kemik kendisi olamaz; IK hedefi zincirin kendisi ya
 * da alt kemiği olamaz.
 */
export function setBoneConstraints(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  constraints: BoneConstraints | undefined,
  label = "Bone constraints",
): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  const { minAngle, maxAngle, follow, target, transform } = constraints ?? {};
  if (minAngle !== undefined && maxAngle !== undefined && minAngle > maxAngle) {
    throw new Error("Minimum angle is larger than maximum angle");
  }
  if (follow && (follow.boneId === boneId || !findBone(layer, follow.boneId))) {
    throw new Error(`Bone ${boneId} cannot follow ${follow.boneId}`);
  }
  if (target && !canTargetBone(layer.bones, boneId, target.boneId, target.chain)) {
    throw new Error(`Bone ${boneId} cannot target ${target.boneId}`);
  }
  if (transform && !canTransformBone(layer.bones, boneId, transform.boneId)) {
    throw new Error(`Bone ${boneId} cannot copy the transform of ${transform.boneId}`);
  }
  const path = constraints?.path;
  if (path) {
    const pathLayer = findLayer(doc, path.layerId);
    if (pathLayer?.type !== "vector" || !pathLayer.shapes.some((s) => s.id === path.shapeId)) {
      throw new Error(`Path not found: ${path.layerId}/${path.shapeId}`);
    }
    if (path.chain < 1) throw new Error("Path chain needs at least one bone");
  }
  const cleaned = cleanConstraints(constraints, (id) => findBone(layer, id) !== undefined);
  const bones = layer.bones.map((b) => (b.id === bone.id ? withConstraints(b, cleaned) : b));
  // Yol kısıtı kalkınca konum kanalı da kalkar.
  const dropPath = !path && doc.animation.bones[boneId]?.path !== undefined;
  return patchDocument(doc, label, {
    layers: withBones(doc, layerId, bones),
    ...(dropPath
      ? {
          animation: withChannel(
            doc.animation,
            { kind: "bone", boneId, property: "path" },
            undefined,
          ),
        }
      : {}),
  });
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

/**
 * Yol kısıtının konumunu (0–1) `frame` karesinde ayarlar (v2.15, otomatik anahtar): kanal
 * yoksa 0. karede kısıtın kayıtlı konumu değişir, başka karede kemiğin `path` kanalı açılır.
 */
export function setBonePathPosition(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  position: number,
  frame: number,
  interpolation = DEFAULT_INTERPOLATION,
): Command {
  const layer = boneLayer(doc, layerId);
  const bone = requireBone(layer, boneId);
  const path = bone.constraints?.path;
  if (!bone.constraints || !path) throw new Error(`Bone ${boneId} has no path constraint`);
  const channel = doc.animation.bones[boneId]?.path;
  const keyed = autoKey(channel, path.position, frame, position, interpolation);
  if (keyed) {
    return patchDocument(doc, "Move along path", {
      animation: withChannel(doc.animation, { kind: "bone", boneId, property: "path" }, keyed),
    });
  }
  const constraints = { ...bone.constraints, path: { ...path, position } };
  const bones = layer.bones.map((b) => (b.id === boneId ? { ...b, constraints } : b));
  return patchDocument(doc, "Move along path", { layers: withBones(doc, layerId, bones) });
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

/**
 * İskeletin içinde olup kemiklere hiç bağlanmamış çizimler ve resimler (v2.16): kemik
 * oynatılınca yerinde kalırlar. Bir katman bütün olarak (katı ya da esnek) bağlıysa altındakiler
 * de onunla gider; noktalarından biri bağlı ya da ağırlıklıysa çizim bağlı sayılır. Noktasız
 * vektörler (boş katman, metin, not) ve iç içe iskeletler sayılmaz.
 */
export function unboundRigLayers(rig: BoneLayer): Layer[] {
  if (rig.bones.length === 0) return [];
  const layerBound = (id: Id) =>
    rig.layerBindings?.[id] !== undefined || rig.flexiBindings?.[id] !== undefined;
  const pointBound = (id: Id) =>
    rig.pointBindings?.[id] !== undefined || rig.pointWeights?.[id] !== undefined;
  const walk = (layer: Layer): Layer[] => {
    if (layerBound(layer.id) || layer.type === "bone") return [];
    if (isContainer(layer)) return layer.children.flatMap(walk);
    if (layer.type === "image" || layer.type === "raster") return [layer];
    if (layer.type !== "vector") return [];
    const ids = layerPointIds(layer);
    return ids.length > 0 && !ids.some(pointBound) ? [layer] : [];
  };
  return rig.children.flatMap(walk);
}

function requireRig(doc: KareDocument, layerId: Id, boneId: Id | null): BoneLayer {
  const rig = rigOf(doc, layerId);
  if (!rig) throw new Error(`Layer is not inside a bone layer: ${layerId}`);
  if (boneId !== null) requireBone(rig, boneId);
  return rig;
}

/** Kaydın `ids` anahtarları dışındaki girdileri. */
function without<T>(record: Readonly<Record<Id, T>> | undefined, ids: ReadonlySet<Id>) {
  return Object.fromEntries(Object.entries(record ?? {}).filter(([id]) => !ids.has(id)));
}

/**
 * Katmanı bütün olarak kemiğe bağlar (`null`: bağı kaldırır). Katmanın esnek bağı varsa
 * kalkar (bir katman ya katı ya esnek bağlıdır).
 */
export function bindLayer(doc: KareDocument, layerId: Id, boneId: Id | null): Command {
  const rig = requireRig(doc, layerId, boneId);
  const label = boneId === null ? "Unbind layer" : "Bind layer";
  const target = new Set([layerId]);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, rig.id, (l) => {
      if (l.type !== "bone") return l;
      const kept = without(l.layerBindings, target);
      return {
        ...l,
        layerBindings: boneId === null ? kept : { ...kept, [layerId]: boneId },
        flexiBindings: without(l.flexiBindings, target),
      };
    }),
  });
}

/**
 * Vektör, resim ya da raster (v2.3) katmanını esnek bağlar: noktaları (resimde ızgara noktaları) `boneIds` kemiklerinden (`null`: tüm kemikler)
 * ağırlıklı etkilenir. `undefined`: esnek bağı kaldırır. Katmanın katı bağı varsa kalkar.
 */
/** Esnek bağlanabilen katman türleri: vektör, resim ve raster (v2.3). */
export function canFlexiBind(layer: Layer | undefined): boolean {
  return layer?.type === "vector" || layer?.type === "image" || layer?.type === "raster";
}

export function flexiBindLayer(
  doc: KareDocument,
  layerId: Id,
  boneIds: readonly Id[] | null | undefined,
): Command {
  const rig = requireRig(doc, layerId, null);
  if (!canFlexiBind(findLayer(doc, layerId))) {
    throw new Error(`Only vector, image and raster layers can be flexi-bound: ${layerId}`);
  }
  for (const boneId of boneIds ?? []) requireBone(rig, boneId);
  if (boneIds && boneIds.length === 0) throw new Error("Flexi-binding needs at least one bone");
  const label = boneIds === undefined ? "Unbind layer" : "Flexi-bind layer";
  const target = new Set([layerId]);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, rig.id, (l) => {
      if (l.type !== "bone") return l;
      const flexiBindings = without(l.flexiBindings, target);
      return {
        ...l,
        layerBindings: without(l.layerBindings, target),
        flexiBindings:
          boneIds === undefined ? flexiBindings : { ...flexiBindings, [layerId]: boneIds },
      };
    }),
  });
}

/**
 * Vektör katmanındaki noktaları kemiğe katı bağlar (`null`: bağı kaldırır). Noktaların
 * boyanmış ağırlıkları silinir.
 */
export function bindPoints(
  doc: KareDocument,
  layerId: Id,
  pointIds: Iterable<Id>,
  boneId: Id | null,
): Command {
  const rig = requireRig(doc, layerId, boneId);
  const label = boneId === null ? "Unbind points" : "Bind points";
  const ids = new Set(pointIds);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, rig.id, (l) => {
      if (l.type !== "bone") return l;
      const kept = without(l.pointBindings, ids);
      const added = boneId === null ? {} : Object.fromEntries([...ids].map((id) => [id, boneId]));
      return {
        ...l,
        pointBindings: { ...kept, ...added },
        pointWeights: without(l.pointWeights, ids),
      };
    }),
  });
}

/**
 * Noktaların boyanmış ağırlıklarını yazar (fırça). Bu noktaların katı bağı kalkar: boyanan
 * nokta ağırlıklarıyla hareket eder.
 */
export function setPointWeights(
  doc: KareDocument,
  layerId: Id,
  weights: ReadonlyMap<Id, BoneWeights>,
  label = "Paint weights",
): Command {
  const rig = requireRig(doc, layerId, null);
  const ids = new Set(weights.keys());
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, rig.id, (l) =>
      l.type === "bone"
        ? {
            ...l,
            pointBindings: without(l.pointBindings, ids),
            pointWeights: { ...without(l.pointWeights, ids), ...Object.fromEntries(weights) },
          }
        : l,
    ),
  });
}

/** Noktaların boyanmış ağırlıklarını siler; esnek bağlı katmanda otomatik ağırlıklara döner. */
export function clearPointWeights(doc: KareDocument, layerId: Id, pointIds: Iterable<Id>): Command {
  const rig = requireRig(doc, layerId, null);
  const ids = new Set(pointIds);
  return patchDocument(doc, "Reset weights", {
    layers: mapLayer(doc.layers, rig.id, (l) =>
      l.type === "bone" ? { ...l, pointWeights: without(l.pointWeights, ids) } : l,
    ),
  });
}

/**
 * Katmandan kemik katmanı koordinatına, dinlenme duruşunda (kanalsız kayıtlı dönüşümlerle):
 * aradaki katmanların dönüşümleri ve katmanın kendisininki.
 */
export function restMatrixInRig(doc: KareDocument, rigId: Id, layerId: Id): Mat2D {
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
