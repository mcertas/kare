import {
  IDENTITY,
  invert,
  multiply,
  rotation,
  scaling,
  transformPoint,
  translation,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import { channelValue } from "./animation";
import type { AnimatableBoneProperty, Animation, Bone } from "./document";
import type { Id } from "./ids";

// İleri kinematik (FK). Her kemiğin bir yerel matrisi vardır (ebeveyn kemiğe göre):
// başlangıç noktasına taşı, açıyla döndür, ölçekle. Kemiğin katmandaki matrisi
// ebeveyninkiyle yerel matrisinin çarpımıdır; böylece ebeveyn dönünce çocuklar da döner.
// Kemik koordinatında kemik (0,0)'dan (length,0)'a uzanır.

/** Kemiğin bir karedeki canlandırılabilir değerleri. */
export type BoneValues = Readonly<Record<AnimatableBoneProperty, number>>;

export function baseBoneValues(bone: Bone): BoneValues {
  const { x, y, angle, length, scale } = bone;
  return { x, y, angle, length, scale };
}

/** Kemiğin `frame` karesindeki değerleri: kanalı olan özellik kanaldan, diğerleri kayıttan. */
export function evaluateBoneValues(animation: Animation, bone: Bone, frame: number): BoneValues {
  const channels = animation.bones[bone.id];
  const base = baseBoneValues(bone);
  if (!channels) return base;
  const value = (property: AnimatableBoneProperty) => {
    const channel = channels[property];
    return (
      (channel && channelValue(channel, frame, `bone:${bone.id}:${property}`)) ?? base[property]
    );
  };
  return {
    x: value("x"),
    y: value("y"),
    angle: value("angle"),
    length: value("length"),
    scale: value("scale"),
  };
}

/** Kemik koordinatından ebeveyn kemiğin (kökte katmanın) koordinatına. */
export function boneLocalMatrix(values: BoneValues): Mat2D {
  return multiply(
    translation(values.x, values.y),
    multiply(rotation((values.angle * Math.PI) / 180), scaling(values.scale)),
  );
}

/**
 * Bütün kemiklerin katman koordinatındaki matrislerini hesaplar. Ebeveyni bulunamayan kemik
 * kök sayılır; (bozuk veride) döngü varsa döngüdeki kemik de kök sayılır.
 */
export function solveBones(
  bones: readonly Bone[],
  valuesOf: (bone: Bone) => BoneValues,
): Map<Id, Mat2D> {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const matrices = new Map<Id, Mat2D>();
  const visiting = new Set<Id>();

  const solve = (bone: Bone): Mat2D => {
    const known = matrices.get(bone.id);
    if (known) return known;
    visiting.add(bone.id);
    const parent = bone.parentId === null ? undefined : byId.get(bone.parentId);
    const parentMatrix = parent && !visiting.has(parent.id) ? solve(parent) : IDENTITY;
    const matrix = multiply(parentMatrix, boneLocalMatrix(valuesOf(bone)));
    visiting.delete(bone.id);
    matrices.set(bone.id, matrix);
    return matrix;
  };

  for (const bone of bones) solve(bone);
  return matrices;
}

/** Kayıtlı değerlerle (dinlenme duruşu) kemik matrisleri. */
export function restBoneMatrices(bones: readonly Bone[]): Map<Id, Mat2D> {
  return solveBones(bones, baseBoneValues);
}

/** Kemiğin başlangıç ve uç noktaları (matrisin koordinatında). */
export function boneEnds(matrix: Mat2D, length: number): { origin: Vec2; tip: Vec2 } {
  return {
    origin: transformPoint(matrix, { x: 0, y: 0 }),
    tip: transformPoint(matrix, { x: length, y: 0 }),
  };
}

/** Matrisin x ekseninin açısı (derece). */
export function matrixAngle(m: Mat2D): number {
  return (Math.atan2(m[1], m[0]) * 180) / Math.PI;
}

/** Benzerlik dönüşümünün (döndür + eşit ölçek) ölçeği. */
function uniformScale(m: Mat2D): number {
  return Math.hypot(m[0], m[1]);
}

/**
 * `target` matrisini (katman koordinatında) `parent` matrisinin altında veren yerel değerler.
 * Kemik matrisleri yalnızca taşıma, döndürme ve eşit ölçekten oluştuğu için kesin çözümdür.
 */
export function localValuesFor(
  target: Mat2D,
  parent: Mat2D,
): Pick<BoneValues, "x" | "y" | "angle" | "scale"> {
  const inverse = invert(parent) ?? IDENTITY;
  const local = multiply(inverse, target);
  return {
    x: local[4],
    y: local[5],
    angle: matrixAngle(local),
    scale: uniformScale(local),
  };
}

/** `id` kemiğinin tüm alt kemikleri (kendisi hariç). */
export function boneDescendants(bones: readonly Bone[], id: Id): Set<Id> {
  const result = new Set<Id>();
  let added = true;
  while (added) {
    added = false;
    for (const bone of bones) {
      if (
        bone.parentId !== null &&
        !result.has(bone.id) &&
        (bone.parentId === id || result.has(bone.parentId))
      ) {
        result.add(bone.id);
        added = true;
      }
    }
  }
  return result;
}

/** `boneId` kemiği `parentId`'nin çocuğu yapılabilir mi (kendisi veya alt kemiği olamaz)? */
export function canReparentBone(bones: readonly Bone[], boneId: Id, parentId: Id | null): boolean {
  if (parentId === null) return true;
  if (parentId === boneId || !bones.some((b) => b.id === parentId)) return false;
  return !boneDescendants(bones, boneId).has(parentId);
}
