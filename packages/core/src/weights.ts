import { IDENTITY, projectOnSegment, type Mat2D, type Vec2 } from "@kare/geometry";
import { boneEnds } from "./bones";
import type { Bone } from "./document";
import type { Id } from "./ids";

// Esnek bağlama (flexi-bind). Nokta birden çok kemikten ağırlıklı etkilenir; noktanın
// dönüşümü kemik dönüşümlerinin ağırlıklı toplamıdır (doğrusal karışım). Ağırlıklar dinlenme
// duruşunda, noktanın kemik parçalarına uzaklığından ve kemiklerin etki alanından gelir.

/** Kemik → ağırlık (0–1). Toplam 1'den küçükse kalan pay noktayı yerinde tutar. */
export type BoneWeights = Readonly<Record<Id, number>>;

/** Bundan küçük otomatik ağırlıklar atılır (uzak kemiklerin önemsiz etkisi). */
const MIN_WEIGHT = 0.001;

/** Dinlenme duruşunda bir kemiğin parçası ve etki alanı yarıçapı, kemik katmanı biriminde. */
export interface WeightSegment {
  readonly id: Id;
  readonly origin: Vec2;
  readonly tip: Vec2;
  readonly radius: number;
}

/**
 * Kemiğin `distance` uzaklıktaki noktaya etkisi: kemiğin üstünde 1, etki alanının sınırında
 * 0,5, iki katı uzaklıkta %0,4. Hiçbir yerde birden sıfıra atlamaz; böylece komşu kemiklerin
 * etkisi yumuşakça karışır. Etki alanı 0 olan kemik etkilemez.
 */
export function boneInfluence(distance: number, radius: number): number {
  if (radius <= 0) return 0;
  const t2 = (distance / radius) ** 2;
  return 1 / (1 + t2 * t2 * t2 * t2);
}

/**
 * Kemiklerin dinlenme duruşundaki parçaları. `ids` verilirse yalnızca o kemikler (`null`:
 * hepsi). Yarıçap kemiğin dinlenme ölçeğini içerir (boy gibi).
 */
export function weightSegments(
  bones: readonly Bone[],
  rest: ReadonlyMap<Id, Mat2D>,
  ids: readonly Id[] | null = null,
): WeightSegment[] {
  const wanted = ids && new Set(ids);
  return bones
    .filter((bone) => !wanted || wanted.has(bone.id))
    .map((bone) => {
      const matrix = rest.get(bone.id) ?? IDENTITY;
      const scale = Math.hypot(matrix[0], matrix[1]);
      return { id: bone.id, ...boneEnds(matrix, bone.length), radius: bone.strength * scale };
    });
}

/** Noktanın (kemik katmanı koordinatında, dinlenme duruşunda) otomatik ağırlıkları; toplamı 1. */
export function autoWeights(point: Vec2, segments: readonly WeightSegment[]): BoneWeights {
  const raw: [Id, number][] = [];
  let total = 0;
  for (const seg of segments) {
    const w = boneInfluence(projectOnSegment(point, seg.origin, seg.tip).distance, seg.radius);
    if (w <= 0) continue;
    raw.push([seg.id, w]);
    total += w;
  }
  if (total <= 0) return {};
  const kept = raw.filter(([, w]) => w / total >= MIN_WEIGHT);
  const keptTotal = kept.reduce((sum, [, w]) => sum + w, 0);
  return Object.fromEntries(kept.map(([id, w]) => [id, w / keptTotal]));
}

export function weightTotal(weights: BoneWeights): number {
  let total = 0;
  for (const w of Object.values(weights)) total += w;
  return total;
}

/** Toplamı 1'i aşan ağırlıkları 1'e indirir; diğerlerini olduğu gibi bırakır. */
export function normalizeWeights(weights: BoneWeights): BoneWeights {
  const total = weightTotal(weights);
  if (total <= 1) return weights;
  return Object.fromEntries(Object.entries(weights).map(([id, w]) => [id, w / total]));
}

/**
 * Ağırlıklı kemik dönüşümü: Σ wᵢ·Dᵢ + (1 − Σ wᵢ)·I. Dönüşümü bilinmeyen kemik sayılmaz.
 * Hiçbir kemik etkilemiyorsa `null` (nokta yerinde kalır).
 */
export function blendDeforms(weights: BoneWeights, deforms: ReadonlyMap<Id, Mat2D>): Mat2D | null {
  let [a, b, c, d, e, f] = [0, 0, 0, 0, 0, 0];
  let total = 0;
  for (const [id, w] of Object.entries(normalizeWeights(weights))) {
    const m = deforms.get(id);
    if (!m || w <= 0) continue;
    a += w * m[0];
    b += w * m[1];
    c += w * m[2];
    d += w * m[3];
    e += w * m[4];
    f += w * m[5];
    total += w;
  }
  if (total <= 0) return null;
  // Kalan pay birim dönüşüme (yerinde kalma) gider.
  const rest = 1 - total;
  return [a + rest, b, c, d + rest, e, f];
}

/**
 * Fırça darbesi: `boneId` kemiğinin ağırlığını `amount` (0–1) oranında artırır ya da
 * azaltır. Artırırken diğer kemikler (ve yerinde kalma payı) orantılı azalır; azaltırken
 * alınan pay diğer kemiklere orantılı dağılır, başka kemik yoksa nokta yerinde kalmaya başlar.
 */
export function paintWeight(
  weights: BoneWeights,
  boneId: Id,
  amount: number,
  mode: "add" | "remove",
): BoneWeights {
  const a = Math.min(1, Math.max(0, amount));
  const current = normalizeWeights(weights);
  const out: Record<Id, number> = {};
  if (mode === "add") {
    for (const [id, w] of Object.entries(current)) out[id] = w * (1 - a);
    out[boneId] = (out[boneId] ?? 0) + a;
  } else {
    const own = current[boneId] ?? 0;
    const removed = own * a;
    const others = weightTotal(current) - own;
    for (const [id, w] of Object.entries(current)) {
      if (id === boneId) out[id] = own - removed;
      else out[id] = w + (others > 0 ? (removed * w) / others : 0);
    }
  }
  // Sıfıra inen kemikler atılır: dosyada gereksiz kayıt kalmasın.
  return Object.fromEntries(Object.entries(out).filter(([, w]) => w > MIN_WEIGHT / 10));
}

/** İki ağırlık kümesi (kayan nokta toleransıyla) aynı mı? */
export function sameWeights(a: BoneWeights, b: BoneWeights): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((id) => Math.abs((a[id] ?? 0) - (b[id] ?? Number.NaN)) < 1e-9);
}
