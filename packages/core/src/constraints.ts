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
import {
  baseBoneValues,
  boneDescendants,
  boneEnds,
  localValuesFor,
  matrixAngle,
  restBoneMatrices,
  solveBones,
  type BoneValues,
} from "./bones";
import type { Bone, IkBend, PathConstraint, TransformConstraint } from "./document";
import type { PathSampler } from "./follow";
import type { Id } from "./ids";

// Kemik kısıtları: açı takibi, açı sınırı ve ters kinematik (IK). Kısıtlar kemiklerin kendi
// (kanallardan gelen) değerlerinden son duruşu hesaplar; dokümanı değiştirmez.

/** CCD yineleme sayısı; zincir kısa olduğundan bu kadarı yeter ve sonuç her karede aynıdır. */
const IK_ITERATIONS = 64;
/** Uç hedefe bu kadar (kemik katmanı birimi) yaklaşınca durulur. */
const IK_TOLERANCE = 1e-4;
/** "Yumuşat" seçeneğinde zincir boyunun bu oranlık son bölümü (bkz. `softGoal`). */
export const IK_SOFTNESS = 0.06;

/** Açıyı kemiğin sınırlarına sıkıştırır; sınır yoksa olduğu gibi. */
export function clampBoneAngle(bone: Bone, angle: number): number {
  const { minAngle, maxAngle } = bone.constraints ?? {};
  let a = angle;
  if (minAngle !== undefined && a < minAngle) a = minAngle;
  if (maxAngle !== undefined && a > maxAngle) a = maxAngle;
  return a;
}

/** -180..180 aralığına indirger. */
function wrapAngle(angle: number): number {
  return angle - 360 * Math.round(angle / 360);
}

/** Kemik ve `length - 1` üst kemiği, kemikten köke doğru (bulunamayan ebeveynde biter). */
export function boneChain(bones: readonly Bone[], boneId: Id, length: number): Id[] {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const chain: Id[] = [];
  let current = byId.get(boneId);
  while (current && chain.length < Math.max(1, length) && !chain.includes(current.id)) {
    chain.push(current.id);
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  return chain;
}

/**
 * `boneId`'nin IK hedefi `targetId` olabilir mi? Hedef var olmalı; zincirdeki bir kemik ya da
 * zincirin üst ucunun alt kemiği olamaz (yoksa zincir döndükçe hedef de kaçar).
 */
export function canTargetBone(
  bones: readonly Bone[],
  boneId: Id,
  targetId: Id,
  chain: number,
): boolean {
  if (!bones.some((b) => b.id === targetId)) return false;
  const ids = boneChain(bones, boneId, chain);
  const top = ids.at(-1);
  if (ids.includes(targetId) || top === undefined) return false;
  return !boneDescendants(bones, top).has(targetId);
}

/**
 * Zinciri döndürür: `chain[0]` kemiğinin ucu `target`'a (kemik katmanı koordinatında) uzanır.
 * İki kemikli zincir önce kesin çözülür, sonra (açı sınırları ya da daha uzun zincirler için)
 * CCD ile inceltilir. Hedefe ulaşılamıyorsa zincir ona doğru uzanır; tam uzanmaya yakın
 * isteğe bağlı yumuşak IK (`softness`) tam uzanmaya yakın diz/dirseğin birden bükülmesini önler.
 * `stretch` (v2.15) ulaşılamayan hedefte zincirin kemiklerini aynı oranda uzatır; `bend`
 * (v2.15) iki kemikli zincirin bükülme yönünü sabitler. Açı sınırları uygulanır. Yeni değerleri
 * döndürür.
 */
export function reachToward(
  bones: readonly Bone[],
  values: ReadonlyMap<Id, BoneValues>,
  chain: readonly Id[],
  target: Vec2,
  options: IkOptions | number = {},
): Map<Id, BoneValues> {
  const {
    softness = 0,
    bend,
    stretch = false,
    squash = false,
  } = typeof options === "number" ? { softness: options } : options;
  const out = new Map(values);
  const byId = new Map(bones.map((b) => [b.id, b]));
  const effector = chain[0];
  const effectorBone = effector === undefined ? undefined : byId.get(effector);
  if (!effectorBone) return out;
  const solve = () => solveBones(bones, (b) => out.get(b.id) ?? baseBoneValues(b));
  let matrices = solve();
  const tip = () => {
    const v = out.get(effectorBone.id);
    return boneEnds(matrices.get(effectorBone.id) ?? IDENTITY, v?.length ?? 0).tip;
  };
  if (stretch) {
    const ratio = Math.max(MIN_SQUASH, stretchRatio(chain, matrices, tip(), target));
    // Uzaksa uzar; `squash` açıksa yakınken kısalır (basılma).
    if (ratio > 1 || (squash && ratio < 1)) {
      // Zincirin her kemiği boyunca uzar; zincirdeki çocuğun başlangıcı da aynı oranda kayar.
      for (const [i, id] of chain.entries()) {
        const v = out.get(id);
        if (!v) continue;
        const moved = i < chain.length - 1 ? { x: v.x * ratio, y: v.y * ratio } : {};
        out.set(id, { ...v, ...moved, length: v.length * ratio });
      }
      matrices = solve();
    }
  }
  const goal =
    softness > 0 && !stretch ? softGoal(chain, matrices, tip(), target, softness) : target;

  /** Kemiği, `from` noktasından `to` doğrultusunu `want` doğrultusuna çevirecek kadar döndür. */
  const turn = (id: Id, from: Vec2, to: Vec2, want: Vec2) => {
    const bone = byId.get(id);
    const v = out.get(id);
    if (!bone || !v || Math.hypot(to.x - from.x, to.y - from.y) < 1e-9) return;
    const delta = wrapAngle(
      ((Math.atan2(want.y - from.y, want.x - from.x) - Math.atan2(to.y - from.y, to.x - from.x)) *
        180) /
        Math.PI,
    );
    const angle = clampBoneAngle(bone, v.angle + delta);
    if (angle === v.angle) return;
    out.set(id, { ...v, angle });
    matrices = solve();
  };

  // İki kemikli zincir (kol, bacak): kosinüs yasasıyla kesin çözüm. Bükülme yönü şimdiki
  // duruştan alınır (düzse saat yönü); böylece kareden kareye yön değişmez.
  const [, upperId] = chain;
  if (chain.length === 2 && upperId !== undefined && effectorBone.parentId === upperId) {
    const o = boneEnds(matrices.get(upperId) ?? IDENTITY, 0).origin;
    const p = boneEnds(matrices.get(effectorBone.id) ?? IDENTITY, 0).origin;
    const t = tip();
    const l1 = Math.hypot(p.x - o.x, p.y - o.y);
    const l2 = Math.hypot(t.x - p.x, t.y - p.y);
    const toGoal = Math.hypot(goal.x - o.x, goal.y - o.y);
    if (l1 > 1e-9 && l2 > 1e-9 && toGoal > 1e-9) {
      const d = Math.min(l1 + l2, Math.max(Math.abs(l1 - l2), toGoal));
      const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
      const inner = Math.acos(Math.min(1, Math.max(-1, cos)));
      const cross = (p.x - o.x) * (t.y - p.y) - (p.y - o.y) * (t.x - p.x);
      const side = bend ? (bend === "clockwise" ? 1 : -1) : cross < 0 ? -1 : 1;
      const base = Math.atan2(goal.y - o.y, goal.x - o.x) - side * inner;
      turn(upperId, o, p, { x: o.x + Math.cos(base), y: o.y + Math.sin(base) });
      const joint = boneEnds(matrices.get(effectorBone.id) ?? IDENTITY, 0).origin;
      turn(effectorBone.id, joint, tip(), goal);
    }
  }

  for (let i = 0; i < IK_ITERATIONS; i++) {
    const before = tip();
    if (Math.hypot(before.x - goal.x, before.y - goal.y) < IK_TOLERANCE) break;
    for (const id of chain) {
      const bone = byId.get(id);
      const v = out.get(id);
      if (!bone || !v) continue;
      const origin = boneEnds(matrices.get(id) ?? IDENTITY, 0).origin;
      const end = tip();
      const toEnd = Math.atan2(end.y - origin.y, end.x - origin.x);
      const toGoal = Math.atan2(goal.y - origin.y, goal.x - origin.x);
      if (Math.hypot(end.x - origin.x, end.y - origin.y) < 1e-9) continue;
      const delta = wrapAngle(((toGoal - toEnd) * 180) / Math.PI);
      const angle = clampBoneAngle(bone, v.angle + delta);
      if (angle === v.angle) continue;
      out.set(id, { ...v, angle });
      matrices = solve();
    }
    const end = tip();
    if (Math.hypot(end.x - goal.x, end.y - goal.y) < IK_TOLERANCE) break;
  }
  return out;
}

/** Basılmada kemik boyunun en küçük oranı (kemik sıfıra inmesin). */
const MIN_SQUASH = 0.01;

/** IK çözümünün seçenekleri. */
export interface IkOptions {
  readonly softness?: number;
  readonly bend?: IkBend;
  readonly stretch?: boolean;
  /** `stretch` ile: hedef yakınsa kemikler kısalır (v2.27). */
  readonly squash?: boolean;
}

/** Eklemler ve uçtan geçen noktalar: zincirin kökünden uca. */
function chainPoints(chain: readonly Id[], matrices: ReadonlyMap<Id, Mat2D>, tip: Vec2): Vec2[] {
  const joints = [...chain].reverse().map((id) => boneEnds(matrices.get(id) ?? IDENTITY, 0).origin);
  return [...joints, tip];
}

function polylineLength(points: readonly Vec2[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return length;
}

/** Esneme oranı: kökten hedefe uzaklık / zincirin boyu (ulaşılabiliyorsa 1 ya da küçük). */
function stretchRatio(
  chain: readonly Id[],
  matrices: ReadonlyMap<Id, Mat2D>,
  tip: Vec2,
  target: Vec2,
): number {
  const points = chainPoints(chain, matrices, tip);
  const root = points[0];
  const length = polylineLength(points);
  if (!root || length <= 1e-9) return 1;
  return Math.hypot(target.x - root.x, target.y - root.y) / length;
}

/**
 * Yumuşak IK: hedef zincirin boyunun son `softness` oranlık bölümüne girince uç ona
 * yumuşakça (üstel) yaklaşır ve zincir tam düzleşmez. Böylece tam uzanmaya yaklaşırken diz
 * veya dirsek açısı birden değişmez ("sıçrama" olmaz); uç hedefin biraz gerisinde kalır.
 */
function softGoal(
  chain: readonly Id[],
  matrices: ReadonlyMap<Id, Mat2D>,
  tip: Vec2,
  target: Vec2,
  softness: number,
): Vec2 {
  // Zincirin boyu: eklemden ekleme uzaklıklar ve son kemik.
  const points = chainPoints(chain, matrices, tip);
  const length = polylineLength(points);
  const root = points[0];
  if (!root || length <= 0) return target;
  const d = Math.hypot(target.x - root.x, target.y - root.y);
  const soft = softness * length;
  const start = length - soft;
  if (d <= start || soft <= 0) return target;
  const reach = start + soft * (1 - Math.exp(-(d - start) / soft));
  return {
    x: root.x + ((target.x - root.x) * reach) / d,
    y: root.y + ((target.y - root.y) * reach) / d,
  };
}

/** Bir karede kısıtlar uygulanmış kemik değerleri ve matrisleri. */
export interface BonePose {
  readonly values: ReadonlyMap<Id, BoneValues>;
  readonly matrices: ReadonlyMap<Id, Mat2D>;
}

/**
 * Kemiklerin kendi değerlerinden (`own`) kısıtlı son duruş: önce açı takibi (izlenen
 * kemiğin kendi açısına göre), sonra açı sınırı, sonra dizideki sırayla IK hedefleri.
 * Geçersiz kısıt (olmayan kemik, kendi alt kemiğini hedefleme) yok sayılır.
 */
export function poseBones(
  bones: readonly Bone[],
  own: ReadonlyMap<Id, BoneValues>,
  paths?: BonePathContext,
): BonePose {
  const byId = new Map(bones.map((b) => [b.id, b]));
  let values = new Map<Id, BoneValues>();
  for (const bone of bones) {
    const v = own.get(bone.id);
    if (!v) continue;
    let angle = v.angle;
    const follow = bone.constraints?.follow;
    const control = follow && follow.boneId !== bone.id ? byId.get(follow.boneId) : undefined;
    const controlValues = control && own.get(control.id);
    if (follow && control && controlValues) {
      angle += follow.ratio * (controlValues.angle - control.angle);
    }
    angle = clampBoneAngle(bone, angle);
    values.set(bone.id, angle === v.angle ? v : { ...v, angle });
  }

  const solve = () => solveBones(bones, (b) => values.get(b.id) ?? baseBoneValues(b));
  let matrices = solve();
  for (const bone of bones) {
    const target = bone.constraints?.target;
    if (!target || !canTargetBone(bones, bone.id, target.boneId, target.chain)) continue;
    const goal = boneEnds(matrices.get(target.boneId) ?? IDENTITY, 0).origin;
    const chain = boneChain(bones, bone.id, target.chain);
    values = reachToward(bones, values, chain, goal, {
      ...(target.softness ? { softness: target.softness } : {}),
      ...(target.bend ? { bend: target.bend } : {}),
      ...(target.stretch ? { stretch: true } : {}),
      ...(target.stretch && target.squash ? { squash: true } : {}),
    });
    matrices = solve();
  }

  // Yol kısıtları (v2.15), IK'dan sonra. Yollar yalnızca sahne çözümünün ikinci geçişinde
  // bilinir; yoksa yok sayılır.
  if (paths) {
    for (const bone of bones) {
      const path = bone.constraints?.path;
      const sampler = path && paths.sampler(path.layerId, path.shapeId);
      if (!path || !sampler) continue;
      values = alongPath(bones, values, boneChain(bones, bone.id, path.chain), sampler, {
        ...path,
        position: paths.position(bone.id) ?? path.position,
      });
      matrices = solve();
    }
  }

  // Dönüşüm kısıtları (v2.15), IK'dan sonra: hedef kemiğin son duruşunu kopyalar.
  for (const bone of bones) {
    const transform = bone.constraints?.transform;
    const v = values.get(bone.id);
    if (!transform || !v || !canTransformBone(bones, bone.id, transform.boneId)) continue;
    const parent = bone.parentId === null ? undefined : matrices.get(bone.parentId);
    const local = transformedValues(
      matrices.get(bone.id) ?? IDENTITY,
      matrices.get(transform.boneId) ?? IDENTITY,
      parent ?? IDENTITY,
      transform,
    );
    // Yerel açı kemiğin kendi açısına en yakın turda kalsın (pişirilen anahtarlar sıçramasın).
    const angle = v.angle + wrapAngle(local.angle - v.angle);
    values.set(bone.id, { ...v, ...local, angle });
    matrices = solve();
  }
  return { values, matrices };
}

/** Matrisin eşit ölçeği. */
function matrixScale(m: Mat2D): number {
  return Math.hypot(m[0], m[1]);
}

/**
 * `boneId`'nin dönüşüm kısıtının hedefi `targetId` olabilir mi? Hedef var olmalı; kemiğin
 * kendisi ya da alt kemiği olamaz (yoksa kemik döndükçe hedef de döner).
 */
export function canTransformBone(bones: readonly Bone[], boneId: Id, targetId: Id): boolean {
  if (boneId === targetId || !bones.some((b) => b.id === targetId)) return false;
  return !boneDescendants(bones, boneId).has(targetId);
}

/**
 * Dönüşüm kısıtının yerel değerleri: kemiğin dünyadaki (kemik katmanındaki) şimdiki duruşu
 * hedefin kaydırılmış duruşuna oranlarla yaklaştırılır, sonra ebeveynin koordinatına çevrilir.
 */
function transformedValues(
  current: Mat2D,
  target: Mat2D,
  parent: Mat2D,
  t: TransformConstraint,
): Pick<BoneValues, "x" | "y" | "angle" | "scale"> {
  const from = transformPoint(current, { x: 0, y: 0 });
  const to = transformPoint(target, { x: t.offsetX, y: t.offsetY });
  const fromAngle = matrixAngle(current);
  const toAngle = matrixAngle(target) + t.offsetAngle;
  const fromScale = matrixScale(current);
  const toScale = matrixScale(target) * t.offsetScale;
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const angle = fromAngle + wrapAngle(toAngle - fromAngle) * t.rotate;
  const world = multiply(
    translation(mix(from.x, to.x, t.translate), mix(from.y, to.y, t.translate)),
    multiply(
      rotation((angle * Math.PI) / 180),
      scaling(Math.max(1e-6, mix(fromScale, toScale, t.scale))),
    ),
  );
  return localValuesFor(world, parent);
}

/**
 * Kemiğin dinlenme duruşunu koruyan kaydırmalar: kısıt açılınca kemik yerinden oynamaz ve
 * hedefle birlikte hareket eder (ör. elin tuttuğu kılıç).
 */
export function restTransformOffsets(
  bones: readonly Bone[],
  boneId: Id,
  targetId: Id,
): Pick<TransformConstraint, "offsetAngle" | "offsetX" | "offsetY" | "offsetScale"> {
  const rest = restBoneMatrices(bones);
  const bone = rest.get(boneId) ?? IDENTITY;
  const target = rest.get(targetId) ?? IDENTITY;
  const inTarget = transformPoint(invert(target) ?? IDENTITY, transformPoint(bone, { x: 0, y: 0 }));
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return {
    offsetAngle: round(wrapAngle(matrixAngle(bone) - matrixAngle(target))),
    offsetX: round(inTarget.x),
    offsetY: round(inTarget.y),
    offsetScale: round(matrixScale(bone) / Math.max(1e-9, matrixScale(target))),
  };
}

/**
 * Yol kısıtının çözümü için sahneden gelen bilgiler: yollar kemik katmanının koordinatında,
 * konum kanalları bu karede.
 */
export interface BonePathContext {
  sampler(layerId: Id, shapeId: Id): PathSampler | null;
  /** Kemiğin `path` kanalının bu karedeki değeri; kanal yoksa `undefined`. */
  position(boneId: Id): number | undefined;
}

/**
 * Zinciri yola dizer: üst uçtaki kemiğin başlangıcı yolun `position` oranındaki noktasına
 * gelir, her kemik kendi (kemik katmanındaki) boyu kadar ilerideki yol noktasına doğru
 * `rotate` oranında döner, sonraki kemik oradan başlar. Kemiklerin boyları değişmez.
 */
function alongPath(
  bones: readonly Bone[],
  values: ReadonlyMap<Id, BoneValues>,
  chain: readonly Id[],
  sampler: PathSampler,
  path: Pick<PathConstraint, "position" | "rotate">,
): Map<Id, BoneValues> {
  const out = new Map(values);
  const byId = new Map(bones.map((b) => [b.id, b]));
  let matrices = solveBones(bones, (b) => out.get(b.id) ?? baseBoneValues(b));
  let distance = path.position * sampler.length;
  for (const id of [...chain].reverse()) {
    const bone = byId.get(id);
    const v = out.get(id);
    if (!bone || !v) continue;
    const current = matrices.get(id) ?? IDENTITY;
    const scale = matrixScale(current);
    const length = v.length * scale;
    const start = sampler.at(distance).point;
    const end = sampler.at(distance + length).point;
    const fromAngle = matrixAngle(current);
    const toAngle =
      Math.hypot(end.x - start.x, end.y - start.y) > 1e-9
        ? (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI
        : fromAngle;
    const angle = fromAngle + wrapAngle(toAngle - fromAngle) * path.rotate;
    const world = multiply(
      translation(start.x, start.y),
      multiply(rotation((angle * Math.PI) / 180), scaling(scale)),
    );
    const parent = bone.parentId === null ? undefined : matrices.get(bone.parentId);
    const local = localValuesFor(world, parent ?? IDENTITY);
    out.set(id, { ...v, ...local, angle: v.angle + wrapAngle(local.angle - v.angle) });
    matrices = solveBones(bones, (b) => out.get(b.id) ?? baseBoneValues(b));
    distance += length;
  }
  return out;
}
