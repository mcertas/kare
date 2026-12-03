import { transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import type { Bone, BonePhysics, PhysicsSpring } from "./document";
import type { Id } from "./ids";

// Kemik fiziği (v2.13): saç, kuyruk, kulak gibi kemikler hareketin arkasından sallanır.
// Dinamik kemiğin ucu bir kütle gibi davranır: kinematik ucuna (animasyonun istediği yere) bir
// yayla bağlıdır, sönümlenir ve isteğe bağlı yerçekimiyle aşağı çekilir; kemiğin boyu korunur.
// Sonuç kemiğin açısına eklenen bir farktır. Benzetim 0. kareden (kurulum duruşu, dinlenme)
// başlar; aynı doküman ve kare her zaman aynı sonucu verir (önbellek yalnızca hız içindir).

export const DEFAULT_PHYSICS: BonePhysics = { stiffness: 0.3, damping: 0.3, gravity: 0 };

/** Konum ve ölçek dinamiği açılınca kullanılan yay (v2.23). */
export const DEFAULT_SPRING: PhysicsSpring = { stiffness: 0.3, damping: 0.3 };

/** Ölçek dinamiği açılınca kullanılan yay: daha sert, kemik en çok üçte bir kadar esnesin. */
export const DEFAULT_STRETCH: PhysicsSpring = { stiffness: 0.6, damping: 0.4 };

/**
 * Fiziğin bir kemiğe bu karede eklediği: açı farkı (derece), konum farkı (ebeveynin
 * koordinatında, kemiğin x/y'sine eklenir) ve ölçek katı (v2.23).
 */
export interface PhysicsOffset {
  readonly angle: number;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export const NO_PHYSICS_OFFSET: PhysicsOffset = { angle: 0, x: 0, y: 0, scale: 1 };

/** Ölçek dinamiğinde kemiğin uzayıp kısalabileceği sınırlar (kat). */
const MIN_STRETCH = 0.5;
const MAX_STRETCH = 2;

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

/** Konum ve ölçek yayının kare başına katsayıları. */
function springCoefficients(spring: PhysicsSpring) {
  const s = Math.min(1, Math.max(0, spring.stiffness));
  const d = Math.min(1, Math.max(0, spring.damping));
  return { spring: 0.01 + 0.99 * s * s, damping: 0.02 + 0.98 * d };
}

/**
 * Ölçek dinamiğinin (boy yönündeki) yayı: konum yayından serttir, yoksa sallanan uç merkezkaçla
 * fazla uzar (jöle hissi küçük bir esneme olmalı).
 */
function stretchCoefficients(spring: PhysicsSpring) {
  const s = Math.min(1, Math.max(0, spring.stiffness));
  const d = Math.min(1, Math.max(0, spring.damping));
  return { spring: 0.1 + 0.9 * s, damping: 0.1 + 0.9 * d };
}

/** Bir dinamik kemiğin kinematik duruşu: başlangıç, kinematik uç ve ayna (negatif ölçek). */
export interface KinematicBone {
  readonly origin: Vec2;
  readonly tip: Vec2;
  readonly mirrored: boolean;
  /** Ebeveynin (kök kemikte kemik katmanının) matrisi: konum farkı bu koordinata çevrilir. */
  readonly parent: Mat2D;
}

/**
 * Bir karenin kinematik duruşu: `offsets` (derece; şimdiye dek hesaplanan üst kemiklerin fizik
 * farkları) uygulanmış kemik matrisleri. Matrisler aynı sabit koordinatta olmalıdır (kemik
 * katmanının üstünün koordinatı), ki katmanın kendi hareketi de kemiği sallasın.
 */
export type KinematicPose = (
  frame: number,
  offsets: ReadonlyMap<Id, PhysicsOffset>,
) => ReadonlyMap<Id, { readonly matrix: Mat2D; readonly length: number; readonly parent: Mat2D }>;

interface TipState {
  p: Vec2;
  v: Vec2;
}

interface Simulation {
  /** Kare kare farklar. */
  readonly offsets: ReadonlyMap<Id, PhysicsOffset>[];
  /** Son benzetilen karedeki uç ve başlangıç (konum dinamiği) durumları. */
  readonly tips: Map<Id, TipState>;
  readonly origins: Map<Id, TipState>;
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
    .filter((b) => b.physics && ((!b.pin && b.length > 0) || b.physics.position))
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
    parent: entry.parent,
  };
}

/** Bir yönün (dünya) matrisin doğrusal kısmının tersiyle yerel karşılığı. */
function toLocal(m: Mat2D, d: Vec2): Vec2 {
  const det = m[0] * m[3] - m[1] * m[2];
  if (Math.abs(det) < 1e-12) return { x: 0, y: 0 };
  return { x: (m[3] * d.x - m[2] * d.y) / det, y: (-m[1] * d.x + m[0] * d.y) / det };
}

const angleOf = (from: Vec2, to: Vec2) => Math.atan2(to.y - from.y, to.x - from.x);

function wrap(radians: number): number {
  return radians - 2 * Math.PI * Math.round(radians / (2 * Math.PI));
}

/** Bir karelik adım: başlangıçları ve uçları ilerletir, bu karenin farklarını döndürür. */
function step(
  dynamic: readonly Bone[],
  frame: number,
  pose: KinematicPose,
  tips: Map<Id, TipState>,
  origins: Map<Id, TipState>,
): Map<Id, PhysicsOffset> {
  const offsets = new Map<Id, PhysicsOffset>();
  const h = 1 / SUBSTEPS;
  for (const bone of dynamic) {
    const physics = bone.physics;
    if (!physics) continue;
    let entry: PhysicsOffset = NO_PHYSICS_OFFSET;

    // Konum dinamiği: başlangıç bir kütle gibi kinematik yerine yayla bağlı.
    if (physics.position) {
      const k = kinematicBone(pose(frame, offsets), bone.id);
      if (k) {
        let state = origins.get(bone.id);
        if (!state) {
          state = { p: k.origin, v: { x: 0, y: 0 } };
        } else {
          const c = springCoefficients(physics.position);
          let { p, v } = state;
          for (let i = 0; i < SUBSTEPS; i++) {
            const ax = c.spring * (k.origin.x - p.x) - c.damping * v.x;
            const ay = c.spring * (k.origin.y - p.y) - c.damping * v.y;
            v = { x: v.x + ax * h, y: v.y + ay * h };
            p = { x: p.x + v.x * h, y: p.y + v.y * h };
          }
          state = { p, v };
        }
        origins.set(bone.id, state);
        const local = toLocal(k.parent, { x: state.p.x - k.origin.x, y: state.p.y - k.origin.y });
        entry = { ...entry, x: local.x, y: local.y };
        offsets.set(bone.id, entry);
      }
    }

    // Açı ve ölçek dinamiği: uç bir kütle gibi kinematik ucuna yayla bağlı.
    const swing = physics.angle !== false;
    const stretch = physics.scale;
    if ((!swing && !stretch) || bone.pin || bone.length <= 0) continue;
    const k = kinematicBone(pose(frame, offsets), bone.id);
    if (!k) continue;
    const length = Math.hypot(k.tip.x - k.origin.x, k.tip.y - k.origin.y);
    const state = tips.get(bone.id);
    if (!state || length < 1e-6) {
      tips.set(bone.id, { p: k.tip, v: { x: 0, y: 0 } });
      continue;
    }
    const c = coefficients(physics, length);
    const cs = stretch ? stretchCoefficients(stretch) : null;
    let { p, v } = state;
    for (let i = 0; i < SUBSTEPS; i++) {
      // Kemik doğrultusu (başlangıçtan uca) ve ona dik yön.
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
      // Açının yayı (yerçekimiyle) ve, ölçek dinamiğinde, boy yönündeki ayrı yay.
      let ax = c.spring * (k.tip.x - p.x) - c.damping * v.x;
      let ay = c.spring * (k.tip.y - p.y) - c.damping * v.y + (swing ? c.gravity : 0);
      if (cs) {
        const radialA = ax * nx + ay * ny;
        const radialV = v.x * nx + v.y * ny;
        const wanted = cs.spring * (length - r) - cs.damping * radialV;
        ax += (wanted - radialA) * nx;
        ay += (wanted - radialA) * ny;
      }
      v = { x: v.x + ax * h, y: v.y + ay * h };
      p = { x: p.x + v.x * h, y: p.y + v.y * h };
      const ex = p.x - k.origin.x;
      const ey = p.y - k.origin.y;
      const er = Math.hypot(ex, ey);
      if (er < 1e-9) continue;
      const mx = ex / er;
      const my = ey / er;
      // Ölçek dinamiği yoksa boy korunur; varsa sınırlar içinde kalır.
      const keep = cs ? Math.min(length * MAX_STRETCH, Math.max(length * MIN_STRETCH, er)) : length;
      if (!swing) {
        // Açı sallanmıyorsa uç kinematik doğrultuda kalır; yalnızca boy değişir.
        const kx = (k.tip.x - k.origin.x) / length;
        const ky = (k.tip.y - k.origin.y) / length;
        const along = ex * kx + ey * ky;
        const kept = cs
          ? Math.min(length * MAX_STRETCH, Math.max(length * MIN_STRETCH, along))
          : length;
        p = { x: k.origin.x + kx * kept, y: k.origin.y + ky * kept };
        const radialV = v.x * kx + v.y * ky;
        v = { x: radialV * kx, y: radialV * ky };
        continue;
      }
      p = { x: k.origin.x + mx * keep, y: k.origin.y + my * keep };
      if (!cs) {
        const radial = v.x * mx + v.y * my;
        v = { x: v.x - radial * mx, y: v.y - radial * my };
      }
    }
    tips.set(bone.id, { p, v });
    const diff = swing ? wrap(angleOf(k.origin, p) - angleOf(k.origin, k.tip)) : 0;
    const ratio = cs ? Math.hypot(p.x - k.origin.x, p.y - k.origin.y) / length : 1;
    entry = { ...entry, angle: ((k.mirrored ? -diff : diff) * 180) / Math.PI, scale: ratio };
    offsets.set(bone.id, entry);
  }
  return offsets;
}

/** Benzetim önbelleği: kemik katmanı ve animasyon nesnesi başına (veri değişmez). */
const cache = new WeakMap<object, WeakMap<object, Simulation>>();

/**
 * Fizikli kemiklerin `frame` karesindeki farkları (açı, konum, ölçek). Tam olmayan karede komşu
 * iki kare karıştırılır. `owner` ve `animation` önbellek anahtarıdır: ikisi aynıyken duruş da aynı
 * olmalıdır.
 */
export function physicsOffsets(
  owner: object,
  animation: object,
  bones: readonly Bone[],
  frame: number,
  pose: KinematicPose,
): ReadonlyMap<Id, PhysicsOffset> {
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
    const origins = new Map<Id, TipState>();
    sim = { offsets: [step(dynamic, 0, pose, tips, origins)], tips, origins };
    byAnimation.set(animation, sim);
  }
  const last = Math.ceil(frame);
  const offsets = sim.offsets as Map<Id, PhysicsOffset>[];
  while (offsets.length <= last) {
    offsets.push(step(dynamic, offsets.length, pose, sim.tips, sim.origins));
  }
  const lo = offsets[Math.floor(frame)] ?? new Map<Id, PhysicsOffset>();
  const hi = offsets[last] ?? lo;
  const t = frame - Math.floor(frame);
  if (t === 0) return lo;
  const out = new Map<Id, PhysicsOffset>();
  const mix = (a: number, b: number) => a + (b - a) * t;
  for (const bone of dynamic) {
    const a = lo.get(bone.id) ?? NO_PHYSICS_OFFSET;
    const b = hi.get(bone.id) ?? NO_PHYSICS_OFFSET;
    out.set(bone.id, {
      angle: mix(a.angle, b.angle),
      x: mix(a.x, b.x),
      y: mix(a.y, b.y),
      scale: mix(a.scale, b.scale),
    });
  }
  return out;
}
