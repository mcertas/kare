// Bükmeler (scene.ts'ten ayrıldı): iskelet (rig), warp alanları, resim ağı ve kemik ağırlıkları,
// esnek bağlama ve nokta bükmeleri. `resolveLayers` üst katmanların durumunu (ParentState) aşağı
// taşır.

import {
  IDENTITY,
  invert,
  multiply,
  scaling,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";

import type { Animation, Bone, KareDocument, Layer } from "./document";
import type { Id } from "./ids";

import {
  autoWeights,
  blendDeforms,
  normalizeWeights,
  weightSegments,
  type BoneWeights,
} from "./weights";
import { warpAffine, type WarpField } from "./warp";
import {
  type ResolvedVectorLayer,
  IMAGE_NET_CELLS,
  IMAGE_WARP_CELLS,
  type ImageMesh,
  type ResolvedBone,
} from "./scene-types";
import { animatedPosition } from "./scene-shapes";

/** En yakın üst kemik katmanının bağlama bilgisi. */
export interface Rig {
  /** Kemik katmanının dünya matrisi ve tersi. */
  readonly world: Mat2D;
  readonly inverse: Mat2D;
  /** Kemiğin dinlenme duruşundan bu kareye dönüşümü, kemik katmanı koordinatında. */
  readonly deforms: ReadonlyMap<Id, Mat2D>;
  readonly layerBindings: Readonly<Record<Id, Id>>;
  readonly pointBindings: Readonly<Record<Id, Id>>;
  readonly flexiBindings: Readonly<Record<Id, readonly Id[] | null>>;
  readonly pointWeights: Readonly<Record<Id, BoneWeights>>;
  readonly bones: readonly Bone[];
  /** Kemiklerin dinlenme matrisleri (kemik katmanı koordinatında). */
  readonly rest: ReadonlyMap<Id, Mat2D>;
  /** Bu karede görünürlük anahtarıyla gizlenmiş kemikler (v2.23). */
  readonly hidden: ReadonlySet<Id>;
}

export interface ParentState {
  id: Id | null;
  matrix: Mat2D;
  opacity: number;
  visible: boolean;
  guide: boolean;
  rig: Rig | null;
  /**
   * Bu katmanın koordinatından en yakın kemik katmanının koordinatına, dinlenme duruşunda
   * (0. karedeki dönüşümlerle). Esnek bağlamanın ağırlıkları bu konumlardan hesaplanır.
   */
  rigRest: Mat2D;
  /** Üst warp katmanlarının bükümleri, dıştan içe. */
  warps: readonly ActiveWarp[];
  /** Yol izleme için ilk geçişte çözülmüş vektör katmanları; yoksa yol izlenmez. */
  paths: ReadonlyMap<Id, ResolvedVectorLayer> | null;
  /** Kemikle sürülen switch katmanlarının bu karedeki alt katmanı. */
  drivenSwitches: ReadonlyMap<Id, Id | null>;
  /** En yakın üst kemik katmanının etkin kemik seti (v1.7); yoksa `null`. */
  boneSet: string | null;
  /** Üst katmanların etkin kostümlerinin seçimleri (v2.12): switch → alt katman. */
  skins: ReadonlyMap<Id, Id>;
  /** Çözülen doküman (sembolün içinde sembol görünümü); semboller buradan bulunur. */
  doc: KareDocument;
  /**
   * İçinden geçilen sembollerin kimlikleri (dıştan içe). İç içe semboller (v2.4) çizilir;
   * bir sembol kendi içinde (döngü) ya da `MAX_SYMBOL_DEPTH`ten derinde çizilmez.
   */
  symbolStack: readonly Id[];
}

/** Bir üst warp katmanının bu karedeki bükümü. */
export interface ActiveWarp {
  readonly field: WarpField;
  /** Warp katmanının dünya matrisi ve tersi. */
  readonly world: Mat2D;
  readonly inverse: Mat2D;
}

/**
 * Noktalara üst warp katmanlarının bükümünü ekler: kemik dönüşümünden sonra, içteki warp'tan
 * dıştakine doğru. Her nokta için kemik dönüşümü ve bükümlerin o noktadaki yerel afin
 * yaklaşımı tek matriste birleşir; böylece nokta tam bükülmüş konumuna gider, kolları bükümle
 * döner ve araçlar tersini mevcut kemik dönüşümleri gibi kullanır.
 */
export function withWarps(
  layer: Layer & { type: "vector" },
  matrix: Mat2D,
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
  deforms: ReadonlyMap<Id, Mat2D>,
  warps: readonly ActiveWarp[],
): ReadonlyMap<Id, Mat2D> {
  const spaces = warpSpaces(matrix, warps);
  if (!spaces) return deforms;
  const out = new Map(deforms);
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const p = animatedPosition(point, animation, frame, offsets);
        out.set(point.id, warped(spaces, deforms.get(point.id) ?? IDENTITY, p));
      }
    }
  }
  return out;
}

/** Bir üst warp'ın bükümü, katmanın koordinatından warp koordinatına ve geri dönüşümle. */
export interface WarpSpace {
  readonly field: WarpField;
  readonly toWarp: Mat2D;
  readonly fromWarp: Mat2D;
}

/** Katman için üst warp'lar, içten dışa; büküm yoksa `null`. */
export function warpSpaces(matrix: Mat2D, warps: readonly ActiveWarp[]): WarpSpace[] | null {
  if (warps.length === 0) return null;
  const inverse = invert(matrix);
  if (!inverse) return null;
  return warps
    .map((w) => ({
      field: w.field,
      toWarp: multiply(w.inverse, matrix),
      fromWarp: multiply(inverse, w.world),
    }))
    .reverse();
}

/** `m` dönüşümünden sonra bükümleri ekler; `p` noktasındaki yerel afin yaklaşımla. */
export function warped(spaces: readonly WarpSpace[], m: Mat2D, p: Vec2): Mat2D {
  let out = m;
  for (const space of spaces) {
    const q = transformPoint(out, p);
    const local = warpAffine(space.field, transformPoint(space.toWarp, q));
    out = multiply(space.fromWarp, multiply(local, multiply(space.toWarp, out)));
  }
  return out;
}

/** Resmin ızgara boyutu: uzun kenarda `IMAGE_WARP_CELLS` hücre, kısa kenar orantılı. */
export function imageGrid(
  width: number,
  height: number,
  cells = IMAGE_WARP_CELLS,
): { cols: number; rows: number } {
  const longest = Math.max(width, height);
  return {
    cols: Math.max(1, Math.round((cells * width) / longest)),
    rows: Math.max(1, Math.round((cells * height) / longest)),
  };
}

/**
 * Resim ızgarasının `k`. noktasının kimliği (v2.14): boyanmış ağırlıklar
 * `BoneLayer.pointWeights` içinde bu kimlikle durur. Izgara resmin boyutundan çıktığı için
 * resim aynı boyutta kaldıkça kimlikler de aynı kalır.
 */
export function imageGridPointId(layerId: Id, k: number): Id {
  return `${layerId}#${k}`;
}

/** Izgaranın `k`. noktasının resimdeki (katman koordinatındaki) dinlenme yeri. */
export function imageGridPoint(
  width: number,
  height: number,
  cols: number,
  rows: number,
  k: number,
) {
  const i = k % (cols + 1);
  const j = Math.floor(k / (cols + 1));
  return { x: (width * i) / cols, y: (height * j) / rows };
}

/**
 * Resmin bükülmüş ızgarası: esnek bağlıysa (v2.3) her ızgara noktası kemiklerin ağırlıklı
 * dönüşümünü izler, üstünde warp varsa ardından bükülür. İkisi de yoksa `null` (düz çizilir).
 */
export function imageMesh(
  width: number,
  height: number,
  matrix: Mat2D,
  warps: readonly ActiveWarp[],
  bones: ImageBoneDeforms | null,
): ImageMesh | null {
  const spaces = warpSpaces(matrix, warps);
  if (!spaces && !bones) return null;
  const net = warps.some((w) => "triangles" in w.field);
  const { cols, rows } =
    bones ?? imageGrid(width, height, net ? IMAGE_NET_CELLS : IMAGE_WARP_CELLS);
  const points: Vec2[] = [];
  const count = (cols + 1) * (rows + 1);
  for (let k = 0; k < count; k++) {
    const p = imageGridPoint(width, height, cols, rows, k);
    const deform = bones?.deforms[k] ?? IDENTITY;
    points.push(transformPoint(spaces ? warped(spaces, deform, p) : deform, p));
  }
  return { cols, rows, points };
}

/** Esnek bağlı resmin ızgara noktalarının kemik dönüşümleri, katman koordinatında. */
export interface ImageBoneDeforms {
  readonly cols: number;
  readonly rows: number;
  /** Izgara sırasıyla (satır satır); etkilenmeyen nokta için `null`. */
  readonly deforms: readonly (Mat2D | null)[];
  /** Izgara noktalarının ağırlıkları, aynı sırayla. */
  readonly weights: readonly BoneWeights[];
}

export interface ImageWeightCache {
  readonly bones: readonly Bone[];
  readonly painted: Readonly<Record<Id, BoneWeights>>;
  readonly ids: readonly Id[] | null;
  readonly rigRest: Mat2D;
  readonly weights: readonly BoneWeights[];
}

/** Esnek bağlı resmin ızgara ağırlıkları dinlenme duruşuna bağlıdır; kareyle değişmez. */
export const imageWeightCache = new WeakMap<Layer, ImageWeightCache>();

export function imageGridWeights(
  layer: Layer & { width: number; height: number },
  cols: number,
  rows: number,
  rig: Rig,
  ids: readonly Id[] | null,
  rigRest: Mat2D,
): readonly BoneWeights[] {
  const cached = imageWeightCache.get(layer);
  if (
    cached &&
    cached.bones === rig.bones &&
    cached.painted === rig.pointWeights &&
    cached.ids === ids &&
    sameMatrix(cached.rigRest, rigRest)
  ) {
    return cached.weights;
  }
  const segments = weightSegments(rig.bones, rig.rest, ids);
  const weights: BoneWeights[] = [];
  const count = (cols + 1) * (rows + 1);
  for (let k = 0; k < count; k++) {
    // Boyanmış ağırlık (v2.14) otomatiğin yerine geçer.
    const painted = rig.pointWeights[imageGridPointId(layer.id, k)];
    if (painted) {
      weights.push(normalizeWeights(painted));
      continue;
    }
    const p = imageGridPoint(layer.width, layer.height, cols, rows, k);
    weights.push(autoWeights(transformPoint(rigRest, p), segments));
  }
  imageWeightCache.set(layer, {
    bones: rig.bones,
    painted: rig.pointWeights,
    ids,
    rigRest,
    weights,
  });
  return weights;
}

/**
 * Esnek bağlı resim ya da raster katmanının (v2.3) ızgara noktalarının kemik dönüşümleri;
 * vektör noktaları gibi yakındaki kemiklerin uzaklığa göre ağırlıklı karışımı. Bağlı değilse
 * `null`.
 */
export function imageBoneDeforms(
  layer: Layer & { width: number; height: number },
  matrix: Mat2D,
  rigRest: Mat2D,
  rig: Rig | null,
): ImageBoneDeforms | null {
  const ids = rig?.flexiBindings[layer.id];
  if (!rig || ids === undefined) return null;
  const inverse = invert(matrix);
  if (!inverse) return null;
  const { cols, rows } = imageGrid(layer.width, layer.height);
  const weights = imageGridWeights(layer, cols, rows, rig, ids, rigRest);
  const perBone = new Map<Id, Mat2D>();
  for (const id of rig.deforms.keys()) {
    const world = worldDeform(rig, id);
    if (world) perBone.set(id, multiply(inverse, multiply(world, matrix)));
  }
  return { cols, rows, deforms: weights.map((w) => blendDeforms(w, perBone)), weights };
}

/** Kemik katmanı koordinatındaki dönüşümü dünya koordinatına taşır: W · D · W⁻¹. */
export function worldDeform(rig: Rig, boneId: Id): Mat2D | null {
  const deform = rig.deforms.get(boneId);
  return deform ? multiply(rig.world, multiply(deform, rig.inverse)) : null;
}

/**
 * Esneme ve basılma: kemik koordinatında boy oranı kadar uzama, `volume` kadar dik basılma.
 * Esnemesi kapalı ya da boyu değişmemiş kemikte birim matris.
 */
export function squashOf(bone: Bone | undefined, resolved: ResolvedBone): Mat2D {
  if (!bone?.squash || bone.length <= 0) return IDENTITY;
  const stretch = resolved.values.length / bone.length;
  if (!(stretch > 0) || Math.abs(stretch - 1) < 1e-9) return IDENTITY;
  const volume = Math.min(1, Math.max(0, bone.squash.volume));
  return scaling(stretch, stretch ** -volume);
}

export function createRig(
  layer: Layer & { type: "bone" },
  world: Mat2D,
  bones: readonly ResolvedBone[],
  hidden: ReadonlySet<Id>,
): Rig {
  const deforms = new Map<Id, Mat2D>();
  const stored = new Map(layer.bones.map((b) => [b.id, b]));
  for (const bone of bones) {
    const restInverse = invert(bone.restMatrix);
    // Etkin olmayan setin kemiği çizimleri oynatmaz (dinlenme duruşunda kalırlar).
    if (!restInverse || bone.inactive) continue;
    deforms.set(
      bone.id,
      multiply(multiply(bone.matrix, squashOf(stored.get(bone.id), bone)), restInverse),
    );
  }
  return {
    world,
    inverse: invert(world) ?? IDENTITY,
    deforms,
    layerBindings: layer.layerBindings ?? {},
    pointBindings: layer.pointBindings ?? {},
    flexiBindings: layer.flexiBindings ?? {},
    pointWeights: layer.pointWeights ?? {},
    bones: layer.bones,
    rest: new Map(bones.map((b) => [b.id, b.restMatrix])),
    hidden,
  };
}

export interface AutoWeightCache {
  readonly bones: readonly Bone[];
  readonly ids: readonly Id[] | null;
  readonly rigRest: Mat2D;
  readonly weights: ReadonlyMap<Id, BoneWeights>;
}

/**
 * Esnek bağlı katmanın otomatik ağırlıkları dinlenme duruşuna bağlıdır, kareyle değişmez;
 * katman, kemikler ve dinlenme matrisi aynı kaldıkça yeniden hesaplanmaz. Önbellek sonucu
 * değiştirmez (`evaluate` saf kalır).
 */
export const autoWeightCache = new WeakMap<Layer, AutoWeightCache>();

export function sameMatrix(a: Mat2D, b: Mat2D): boolean {
  return a.every((v, i) => v === b[i]);
}

export function flexiWeights(
  layer: Layer & { type: "vector" },
  rig: Rig,
  ids: readonly Id[] | null,
  rigRest: Mat2D,
): ReadonlyMap<Id, BoneWeights> {
  const cached = autoWeightCache.get(layer);
  if (
    cached &&
    cached.bones === rig.bones &&
    cached.ids === ids &&
    sameMatrix(cached.rigRest, rigRest)
  ) {
    return cached.weights;
  }
  const segments = weightSegments(rig.bones, rig.rest, ids);
  const weights = new Map<Id, BoneWeights>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        weights.set(point.id, autoWeights(transformPoint(rigRest, point), segments));
      }
    }
  }
  autoWeightCache.set(layer, { bones: rig.bones, ids, rigRest, weights });
  return weights;
}

export interface PointDeforms {
  readonly deforms: ReadonlyMap<Id, Mat2D>;
  readonly weights: ReadonlyMap<Id, BoneWeights>;
}

export const NO_DEFORMS: PointDeforms = { deforms: new Map(), weights: new Map() };

/**
 * Vektör katmanındaki kemiklerden etkilenen noktaların katman koordinatındaki dönüşümleri.
 * Öncelik: katı bağlama, sonra boyanmış ağırlıklar, sonra katmanın esnek bağlaması.
 */
export function pointDeformsFor(
  layer: Layer & { type: "vector" },
  matrix: Mat2D,
  rigRest: Mat2D,
  rig: Rig | null,
): PointDeforms {
  if (!rig) return NO_DEFORMS;
  const inverse = invert(matrix);
  if (!inverse) return NO_DEFORMS;
  const flexi = rig.flexiBindings[layer.id];
  const auto = flexi === undefined ? null : flexiWeights(layer, rig, flexi, rigRest);
  // Kemik dönüşümleri bu katmanın koordinatında (L⁻¹ · W·D·W⁻¹ · L); gerekince bir kez.
  let perBone: Map<Id, Mat2D> | null = null;
  const layerDeforms = (): Map<Id, Mat2D> => {
    if (perBone) return perBone;
    const built = new Map<Id, Mat2D>();
    for (const id of rig.deforms.keys()) {
      const world = worldDeform(rig, id);
      if (world) built.set(id, multiply(inverse, multiply(world, matrix)));
    }
    perBone = built;
    return built;
  };
  const deforms = new Map<Id, Mat2D>();
  const weights = new Map<Id, BoneWeights>();
  for (const shape of layer.shapes) {
    for (const contour of shape.contours) {
      for (const point of contour.points) {
        const rigid = rig.pointBindings[point.id];
        if (rigid !== undefined) {
          const m = layerDeforms().get(rigid);
          if (m) deforms.set(point.id, m);
          weights.set(point.id, { [rigid]: 1 });
          continue;
        }
        const painted = rig.pointWeights[point.id];
        const w = painted ? normalizeWeights(painted) : auto?.get(point.id);
        if (!w) continue;
        weights.set(point.id, w);
        const m = blendDeforms(w, layerDeforms());
        if (m) deforms.set(point.id, m);
      }
    }
  }
  return { deforms, weights };
}
