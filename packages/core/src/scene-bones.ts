// Kemiklerin bir karedeki hali (scene.ts'ten ayrıldı): kemik setleri, aksiyonlar, gecikme, fizik,
// kısıtlar ve yol izleyen kemikler.

import { physicsBones, physicsOffsets, type KinematicPose, type PhysicsOffset } from "./physics";
import { IDENTITY, invert, multiply, transformPoint, type Mat2D } from "@kare/geometry";
import { applyBoneActions, type ActiveAction } from "./actions";
import { channelValue, evaluateLayerProperties } from "./animation";
import { evaluateBoneValues, restBoneMatrices, type BoneValues } from "./bones";
import { poseBones, type BonePathContext } from "./constraints";

import type { Animation, Bone, KareDocument, Layer } from "./document";
import type { Id } from "./ids";
import { layerMatrix } from "./layers";

import { pathSampler, type PathSampler } from "./follow";
import { type ResolvedBone, type ResolvedVectorLayer } from "./scene-types";
import { evaluate } from "./scene";

/** Kemik katmanının bu karedeki etkin seti (kanal, kayıt ya da ilk set); set yoksa `null`. */
export function activeBoneSet(
  layer: Layer & { type: "bone" },
  animation: Animation,
  frame: number,
): string | null {
  const sets = [...new Set(layer.bones.flatMap((b) => (b.set ? [b.set] : [])))];
  if (sets.length === 0) return null;
  const channel = animation.switches[layer.id];
  const keyed = channel ? channelValue(channel, frame) : undefined;
  if (keyed !== undefined && sets.includes(keyed)) return keyed;
  if (layer.activeSet !== undefined && sets.includes(layer.activeSet)) return layer.activeSet;
  return sets[0] ?? null;
}

/** Kemiklerin bu karedeki ebeveynleri (canlandırılmış ebeveyn kanalıyla). */
export function bonesAtFrame(bones: readonly Bone[], animation: Animation, frame: number): Bone[] {
  const parents = animation.boneParents;
  if (!parents) return [...bones];
  const ids = new Set(bones.map((b) => b.id));
  return bones.map((bone) => {
    const channel = parents[bone.id];
    const value = channel && channelValue(channel, frame);
    if (value === undefined) return bone;
    const parentId = value === "" || !ids.has(value) || value === bone.id ? null : value;
    return parentId === bone.parentId ? bone : { ...bone, parentId };
  });
}

/** Kemiklerin aksiyonlu kendi değerleri (kısıtlardan önce). */
export function ownWithActions(
  bones: readonly Bone[],
  animation: Animation,
  frame: number,
  actives: readonly ActiveAction[],
): { own: Map<Id, BoneValues>; withActions: Map<Id, BoneValues> } {
  const own = new Map(bones.map((b) => [b.id, evaluateBoneValues(animation, b, frame)]));
  const withActions =
    actives.length === 0
      ? own
      : new Map([...own].map(([id, v]) => [id, applyBoneActions(actives, id, v)]));
  return { own, withActions };
}

/**
 * Gecikmeli takip: kemik, üst kemiklerinin önceki karelerdeki hareketini izler. Kemiğin ucu
 * (gecikmesiz duruştaki) son `frames` karedeki ortalama yerine doğru `amount` oranında
 * döndürülür; böylece hem dönme hem taşıma arkada iz bırakır. Önceki kareler aksiyonsuz ve
 * gecikmesiz hesaplanır (döngü olmaz).
 */
export function applyDelays(
  source: readonly Bone[],
  animation: Animation,
  frame: number,
  values: Map<Id, BoneValues>,
  matrices: ReadonlyMap<Id, Mat2D>,
): Map<Id, BoneValues> | null {
  const delayed = source.filter((b) => b.delay && b.delay.frames > 0 && b.delay.amount > 0);
  if (delayed.length === 0) return null;
  const past = new Map<number, ReadonlyMap<Id, Mat2D>>();
  const poseAt = (f: number) => {
    let known = past.get(f);
    if (!known) {
      const bones = bonesAtFrame(source, animation, f);
      known = poseBones(bones, ownWithActions(bones, animation, f, []).own).matrices;
      past.set(f, known);
    }
    return known;
  };
  const next = new Map(values);
  for (const bone of delayed) {
    const delay = bone.delay;
    const matrix = matrices.get(bone.id);
    const v = next.get(bone.id);
    if (!delay || !matrix || !v) continue;
    const n = Math.round(delay.frames);
    let x = 0;
    let y = 0;
    let count = 0;
    for (let k = 1; k <= n; k++) {
      const m = poseAt(Math.max(0, frame - k)).get(bone.id);
      if (!m) continue;
      const tip = transformPoint(m, { x: v.length, y: 0 });
      x += tip.x;
      y += tip.y;
      count++;
    }
    if (count === 0) continue;
    const origin = transformPoint(matrix, { x: 0, y: 0 });
    const now = Math.atan2(matrix[1], matrix[0]);
    const wanted = Math.atan2(y / count - origin.y, x / count - origin.x);
    let diff = wanted - now;
    diff -= 2 * Math.PI * Math.round(diff / (2 * Math.PI));
    const amount = Math.min(1, Math.max(0, delay.amount));
    next.set(bone.id, { ...v, angle: v.angle + ((diff * 180) / Math.PI) * amount });
  }
  return next;
}

/** Fizik farklarını kemik değerlerine ekler: açı ve konum toplanır, ölçek çarpılır (v2.23). */
export function withPhysics(
  values: ReadonlyMap<Id, BoneValues>,
  offsets: ReadonlyMap<Id, PhysicsOffset>,
): ReadonlyMap<Id, BoneValues> {
  if (offsets.size === 0) return values;
  return new Map(
    [...values].map(([id, v]) => {
      const o = offsets.get(id);
      if (!o) return [id, v];
      return [
        id,
        { ...v, angle: v.angle + o.angle, x: v.x + o.x, y: v.y + o.y, scale: v.scale * o.scale },
      ];
    }),
  );
}

/**
 * Fizik (v2.13) için kinematik duruş: `f` karesinde aksiyonsuz kendi değerler, verilen açı
 * farklarıyla; matrisler kemik katmanının üstünün koordinatında (katmanın kendi hareketi de
 * kemikleri sallasın).
 */
export function kinematicPose(
  source: readonly Bone[],
  animation: Animation,
  layer: Layer & { type: "bone" },
): KinematicPose {
  return (f, offsets) => {
    const bones = bonesAtFrame(source, animation, f);
    const own = ownWithActions(bones, animation, f, []).own;
    const shifted = withPhysics(own, offsets);
    const { values, matrices } = poseBones(bones, shifted);
    const outer = layerMatrix(evaluateLayerProperties(animation, layer, f).transform);
    const parentOf = new Map(bones.map((b) => [b.id, b.parentId]));
    return new Map(
      [...matrices].map(([id, m]) => {
        const parentId = parentOf.get(id) ?? null;
        const parentMatrix = parentId === null ? undefined : matrices.get(parentId);
        return [
          id,
          {
            matrix: multiply(outer, m),
            length: values.get(id)?.length ?? 0,
            parent: parentMatrix ? multiply(outer, parentMatrix) : outer,
          },
        ];
      }),
    );
  };
}

/**
 * Kemik katmanındaki fizikli kemiklerin `frame` (katmanın kendi karesi) karesindeki açı
 * farkları, derece (v2.13). Pişirme ve araçlar için.
 */
export function bonePhysicsAt(
  layer: Layer & { type: "bone" },
  animation: Animation,
  frame: number,
): ReadonlyMap<Id, PhysicsOffset> {
  if (physicsBones(layer.bones).length === 0) return new Map();
  return physicsOffsets(
    layer,
    animation,
    layer.bones,
    frame,
    kinematicPose(layer.bones, animation, layer),
  );
}

export function resolveBones(
  source: readonly Bone[],
  animation: Animation,
  frame: number,
  actives: readonly ActiveAction[],
  activeSet: string | null = null,
  layer?: Layer & { type: "bone" },
  paths?: BonePathContext,
): readonly ResolvedBone[] {
  // Canlandırılmış ebeveynler bu kareye uygulanır; dinlenme duruşu kayıtlı ebeveynlerle.
  const bones = bonesAtFrame(source, animation, frame);
  const { own, withActions } = ownWithActions(bones, animation, frame, actives);
  // Aksiyon farkları kemiğin kendi değerlerine eklenir; kısıtlar bunların üstüne uygulanır.
  let { values, matrices } = poseBones(bones, withActions, paths);
  const delayed = applyDelays(bones, animation, frame, new Map(withActions), matrices);
  if (delayed) ({ values, matrices } = poseBones(bones, delayed, paths));
  // Fizik (v2.13): sallanan kemiklerin açı farkları, gecikmenin üstüne eklenir.
  if (layer && physicsBones(source).length > 0) {
    const offsets = physicsOffsets(
      layer,
      animation,
      source,
      frame,
      kinematicPose(source, animation, layer),
    );
    if (offsets.size > 0) {
      const shifted = withPhysics(delayed ?? withActions, offsets);
      ({ values, matrices } = poseBones(bones, shifted, paths));
    }
  }
  // Dinlenme duruşu kayıtlı değerlerdir; kısıtlar kurulum duruşunu değiştirmez.
  const rest = restBoneMatrices(source);
  return bones.map((bone) => ({
    id: bone.id,
    name: bone.name,
    parentId: bone.parentId,
    color: bone.color,
    // Etkin olmayan setin kemikleri gizlidir ve çizimleri oynatmaz.
    hidden: bone.hidden || (activeSet !== null && !!bone.set && bone.set !== activeSet),
    inactive: activeSet !== null && !!bone.set && bone.set !== activeSet,
    values: values.get(bone.id) ?? evaluateBoneValues(animation, bone, frame),
    ownValues: own.get(bone.id) ?? evaluateBoneValues(animation, bone, frame),
    matrix: matrices.get(bone.id) ?? IDENTITY,
    restMatrix: rest.get(bone.id) ?? IDENTITY,
  }));
}

/** Kemiklerde yol kısıtı (v2.15) var mı (iç içe katmanlar ve semboller dahil)? */
export function hasBonePaths(doc: KareDocument): boolean {
  const visit = (layers: readonly Layer[]): boolean =>
    layers.some(
      (l) =>
        (l.type === "bone" && l.bones.some((b) => b.constraints?.path)) ||
        ("children" in l && visit(l.children)),
    );
  return visit(doc.layers) || (doc.symbols ?? []).some((s) => visit(s.layers));
}

/**
 * Yol kısıtının bağlamı (v2.15): yollar ilk geçişte çözülmüş vektör katmanlarından, kemik
 * katmanının (dünya matrisi `world`) koordinatına taşınarak okunur; konum kanalları bu karede.
 */
export function bonePathContext(
  paths: ReadonlyMap<Id, ResolvedVectorLayer>,
  world: Mat2D,
  animation: Animation,
  frame: number,
): BonePathContext {
  const inverse = invert(world) ?? IDENTITY;
  const cache = new Map<string, PathSampler | null>();
  return {
    sampler(layerId, shapeId) {
      const key = `${layerId}/${shapeId}`;
      if (!cache.has(key)) {
        const layer = paths.get(layerId);
        const contour = layer?.shapes.find((s) => s.id === shapeId)?.contours[0];
        cache.set(
          key,
          layer && contour ? pathSampler(contour, multiply(inverse, layer.matrix)) : null,
        );
      }
      return cache.get(key) ?? null;
    },
    position(boneId) {
      const channel = animation.bones[boneId]?.path;
      return channel && channelValue(channel, frame, `bone:${boneId}:path`);
    },
  };
}

/**
 * Kemik katmanının `frame` karesindeki yol kısıtı bağlamı (pişirme için); yol kısıtı yoksa ya
 * da katman bu karede çözülmüyorsa `undefined`.
 */
export function bonePathContextAt(
  doc: KareDocument,
  layerId: Id,
  frame: number,
): BonePathContext | undefined {
  if (!hasBonePaths(doc)) return undefined;
  const scene = evaluate(doc, frame);
  const rig = scene.layers.find((l) => l.id === layerId);
  if (rig?.kind !== "bone") return undefined;
  const paths = new Map<Id, ResolvedVectorLayer>();
  for (const l of scene.layers) if (l.kind === "vector") paths.set(l.id, l);
  return bonePathContext(paths, rig.matrix, doc.animation, frame);
}
