import { transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import type { Bone, BonePhysics } from "./document";
import type { Id } from "./ids";

// Kemik fiziği (v2.13): saç, kuyruk, kulak gibi kemikler hareketin arkasından sallanır.
// Dinamik kemiğin ucu bir kütle gibi davranır: kinematik ucuna (animasyonun istediği yere) bir
// yayla bağlıdır, sönümlenir ve isteğe bağlı yerçekimiyle aşağı çekilir; kemiğin boyu korunur.
// Sonuç kemiğin açısına eklenen bir farktır. Benzetim 0. kareden (kurulum duruşu, dinlenme)
// başlar; aynı doküman ve kare her zaman aynı sonucu verir (önbellek yalnızca hız içindir).

export const DEFAULT_PHYSICS: BonePhysics = { stiffness: 0.3, damping: 0.3, gravity: 0 };

/** Kare başına alt adım: sert yaylarda da kararlı kalsın. */
const SUBSTEPS = 4;

/** Ayarların kare başına benzetim katsayıları. */
function coefficients(physics: BonePhysics, length: number) {
  const s = Math.min(1, Math.max(0, physics.stiffness));
  const d = Math.min(1, Math.max(0, physics.damping));
  const g = Math.min(1, Math.max(-1, physics.gravity));
  return {
    spring: 0.01 + 0.99 * s * s,
    damping: 0.02 + 0.98 * d,
    gravity: g * Math.max(1, length) * 0.05,
  };
}

/** Bir dinamik kemiğin kinematik duruşu: başlangıç, kinematik uç ve ayna (negatif ölçek). */
export interface KinematicBone {
  readonly origin: Vec2;
  readonly tip: Vec2;
  readonly mirrored: boolean;
}

/**
 * Bir karenin kinematik duruşu: `offsets` (derece; şimdiye dek hesaplanan üst kemiklerin fizik
 * farkları) uygulanmış kemik matrisleri. Matrisler aynı sabit koordinatta olmalıdır (kemik
 * katmanının üstünün koordinatı), ki katmanın kendi hareketi de kemiği sallasın.
 */
export type KinematicPose = (
  frame: number,
  offsets: ReadonlyMap<Id, number>,
) => ReadonlyMap<Id, { readonly matrix: Mat2D; readonly length: number }>;

interface TipState {
  p: Vec2;
  v: Vec2;
}

interface Simulation {
  /** Kare kare açı farkları (derece). */
  readonly offsets: ReadonlyMap<Id, number>[];
  /** Son benzetilen karedeki uç durumları. */
  readonly tips: Map<Id, TipState>;
}

/** Fizikli kemikler, üstten alta (ebeveyn çocuğundan önce). */
export function physicsBones(bones: readonly Bone[]): Bone[] {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const depth = (bone: Bone): number => {
    let d = 0;
    let parent = bone.parentId === null ? undefined : byId.get(bone.parentId);
    while (parent && d < bones.length) {
      d++;
      parent = parent.parentId === null ? undefined : byId.get(parent.parentId);
    }
    return d;
  };
  return bones
    .filter((b) => b.physics && !b.pin && b.length > 0)
    .map((b) => ({ b, d: depth(b) }))
    .sort((x, y) => x.d - y.d)
    .map((x) => x.b);
}

function kinematicBone(pose: ReturnType<KinematicPose>, id: Id): KinematicBone | null {
  const entry = pose.get(id);
  if (!entry) return null;
  const m = entry.matrix;
  return {
    origin: transformPoint(m, { x: 0, y: 0 }),
    tip: transformPoint(m, { x: entry.length, y: 0 }),
    mirrored: m[0] * m[3] - m[1] * m[2] < 0,
  };
}

const angleOf = (from: Vec2, to: Vec2) => Math.atan2(to.y - from.y, to.x - from.x);

function wrap(radians: number): number {
  return radians - 2 * Math.PI * Math.round(radians / (2 * Math.PI));
}

/** Bir karelik adım: uçları ilerletir, bu karenin farklarını döndürür. */
function step(
  dynamic: readonly Bone[],
  frame: number,
  pose: KinematicPose,
  tips: Map<Id, TipState>,
): Map<Id, number> {
  const offsets = new Map<Id, number>();
  for (const bone of dynamic) {
    const physics = bone.physics;
    const k = physics && kinematicBone(pose(frame, offsets), bone.id);
    if (!physics || !k) continue;
    const length = Math.hypot(k.tip.x - k.origin.x, k.tip.y - k.origin.y);
    let state = tips.get(bone.id);
    if (!state || length < 1e-6) {
      state = { p: k.tip, v: { x: 0, y: 0 } };
      tips.set(bone.id, state);
      continue;
    }
    const c = coefficients(physics, length);
    const h = 1 / SUBSTEPS;
    let { p, v } = state;
    for (let i = 0; i < SUBSTEPS; i++) {
      const ax = c.spring * (k.tip.x - p.x) - c.damping * v.x;
      const ay = c.spring * (k.tip.y - p.y) - c.damping * v.y + c.gravity;
      v = { x: v.x + ax * h, y: v.y + ay * h };
      p = { x: p.x + v.x * h, y: p.y + v.y * h };
      // Boy korunur: uç, başlangıç çevresindeki çembere çekilir; hızın dışa bileşeni atılır.
      const dx = p.x - k.origin.x;
      const dy = p.y - k.origin.y;
      const r = Math.hypot(dx, dy);
      if (r < 1e-9) {
        p = k.tip;
        v = { x: 0, y: 0 };
        continue;
      }
      const nx = dx / r;
      const ny = dy / r;
      p = { x: k.origin.x + nx * length, y: k.origin.y + ny * length };
      const radial = v.x * nx + v.y * ny;
      v = { x: v.x - radial * nx, y: v.y - radial * ny };
    }
    tips.set(bone.id, { p, v });
    const diff = wrap(angleOf(k.origin, p) - angleOf(k.origin, k.tip));
    offsets.set(bone.id, ((k.mirrored ? -diff : diff) * 180) / Math.PI);
  }
  return offsets;
}

/** Benzetim önbelleği: kemik katmanı ve animasyon nesnesi başına (veri değişmez). */
const cache = new WeakMap<object, WeakMap<object, Simulation>>();

/**
 * Fizikli kemiklerin `frame` karesindeki açı farkları (derece). Tam olmayan karede komşu iki
 * kare karıştırılır. `owner` ve `animation` önbellek anahtarıdır: ikisi aynıyken duruş da aynı
 * olmalıdır.
 */
export function physicsOffsets(
  owner: object,
  animation: object,
  bones: readonly Bone[],
  frame: number,
  pose: KinematicPose,
): ReadonlyMap<Id, number> {
  const dynamic = physicsBones(bones);
  if (dynamic.length === 0 || frame <= 0) return new Map();
  let byAnimation = cache.get(owner);
  if (!byAnimation) {
    byAnimation = new WeakMap();
    cache.set(owner, byAnimation);
  }
  let sim = byAnimation.get(animation);
  if (!sim) {
    const tips = new Map<Id, TipState>();
    sim = { offsets: [step(dynamic, 0, pose, tips)], tips };
    byAnimation.set(animation, sim);
  }
  const last = Math.ceil(frame);
  const offsets = sim.offsets as Map<Id, number>[];
  while (offsets.length <= last) offsets.push(step(dynamic, offsets.length, pose, sim.tips));
  const lo = offsets[Math.floor(frame)] ?? new Map<Id, number>();
  const hi = offsets[last] ?? lo;
  const t = frame - Math.floor(frame);
  if (t === 0) return lo;
  const out = new Map<Id, number>();
  for (const bone of dynamic) {
    const a = lo.get(bone.id) ?? 0;
    const b = hi.get(bone.id) ?? 0;
    out.set(bone.id, a + (b - a) * t);
  }
  return out;
}
