import {
  mapLayer,
  patchDocument,
  type BoneLayer,
  type Command,
  type Id,
  type ImageLayer,
  type KareDocument,
  type Layer,
} from "@kare/core";
import type { PsdImport } from "./psd";
import { t } from "../i18n";

// PSD'yi yeniden içe aktarma (v2.3): daha önce içe aktarılmış katmanı (kök grup ya da kemik
// katmanı) güncel PSD'den günceller. Katmanlar adlarına ve gruplardaki yerlerine göre eşleşir:
// eşleşen resimlerin yalnızca pikselleri ve PSD'deki yeri değişir; kimlikleri aynı kaldığı için
// kemik bağları, anahtarlar ve efektler korunur. Yeni katmanlar eklenir (kemik adı eşleşirse
// bağlanır), PSD'de artık olmayanlar silinmez, rapor edilir. Tek geri alma adımı.

export interface ReimportReport {
  /** Pikselleri, boyutu ya da yeri değişen resimler (aynı kalanlar sayılmaz). */
  readonly updated: number;
  /** Eklenen katmanların adları (gruplar içindekilerle birlikte sayılmaz). */
  readonly added: readonly string[];
  /** PSD'de artık olmayan resimlerin adları (silinmez). */
  readonly missing: readonly string[];
}

export interface Reimport {
  readonly command: Command;
  readonly report: ReimportReport;
}

/** Kardeşler arasında eşleşme anahtarı: ad ve aynı adlı kardeşler arasındaki sıra. */
function keyed(layers: readonly Layer[]): Map<string, Layer> {
  const seen = new Map<string, number>();
  const out = new Map<string, Layer>();
  for (const layer of layers) {
    const n = seen.get(layer.name) ?? 0;
    seen.set(layer.name, n + 1);
    out.set(`${layer.name}\u0000${n}`, layer);
  }
  return out;
}

const childrenOf = (layer: Layer): readonly Layer[] | null =>
  "children" in layer ? layer.children : null;

function imageNames(layer: Layer): string[] {
  if (layer.type === "image") return [layer.name];
  return (childrenOf(layer) ?? []).flatMap(imageNames);
}

interface Merge {
  updated: number;
  readonly added: string[];
  readonly missing: string[];
  /** Eklenen katman → yeni içe aktarmadaki bağın kemik adı (ve esnek mi). */
  readonly bindings: Map<Id, { bone: string | null; flex: boolean }>;
}

/** Eşleşen resmi yeni resimle günceller: pikseller, boyut ve PSD'deki yer. */
function updateImage(old: ImageLayer, next: ImageLayer): ImageLayer {
  const t = old.transform;
  const centered = t.pivotX === old.width / 2 && t.pivotY === old.height / 2;
  const dx = next.transform.x - t.x;
  const dy = next.transform.y - t.y;
  return {
    ...old,
    src: next.src,
    width: next.width,
    height: next.height,
    transform: {
      ...t,
      x: next.transform.x,
      y: next.transform.y,
      // Ortalanmış pivot ortada kalır; elle taşınmış pivot sayfadaki yerinde kalır.
      pivotX: centered ? next.width / 2 : t.pivotX - dx,
      pivotY: centered ? next.height / 2 : t.pivotY - dy,
    },
  };
}

/** Bir kapsayıcının alt katmanlarını yenileriyle birleştirir (sıra eski düzende kalır). */
function mergeChildren(
  oldChildren: readonly Layer[],
  newChildren: readonly Layer[],
  newBindings: (id: Id) => { bone: string | null; flex: boolean },
  merge: Merge,
): Layer[] {
  const fresh = keyed(newChildren);
  const matched = new Set<string>();
  const out: Layer[] = [];
  const oldKeys = [...keyed(oldChildren).entries()];
  for (const [key, old] of oldKeys) {
    const next = fresh.get(key);
    if (next && old.type === "image" && next.type === "image") {
      matched.add(key);
      const same =
        old.src === next.src &&
        old.width === next.width &&
        old.height === next.height &&
        old.transform.x === next.transform.x &&
        old.transform.y === next.transform.y;
      if (same) {
        out.push(old);
        continue;
      }
      merge.updated += 1;
      out.push(updateImage(old, next));
      continue;
    }
    const oldKids = childrenOf(old);
    const newKids = next ? childrenOf(next) : null;
    if (next && oldKids && newKids && old.type !== "bone" && next.type !== "bone") {
      matched.add(key);
      out.push({
        ...old,
        children: mergeChildren(oldKids, newKids, newBindings, merge),
      } as Layer);
      continue;
    }
    // PSD'de karşılığı yok (ya da türü değişti): katman kalır, resimleri raporlanır.
    merge.missing.push(...imageNames(old));
    out.push(old);
  }
  // Yeni katmanlar, PSD'deki sırasına göre: bir önceki eşleşen kardeşin hemen üstüne.
  let insertAt = 0;
  for (const [key, next] of keyed(newChildren)) {
    if (matched.has(key)) {
      const old = keyed(oldChildren).get(key);
      const at = old ? out.findIndex((l) => l.id === old.id) : -1;
      if (at >= 0) insertAt = at + 1;
      continue;
    }
    out.splice(insertAt, 0, next);
    insertAt += 1;
    merge.added.push(next.name);
    collectBindings(next, newBindings, merge);
  }
  return out;
}

function collectBindings(
  layer: Layer,
  newBindings: (id: Id) => { bone: string | null; flex: boolean },
  merge: Merge,
) {
  const binding = newBindings(layer.id);
  if (binding.bone !== null || binding.flex) merge.bindings.set(layer.id, binding);
  for (const child of childrenOf(layer) ?? []) collectBindings(child, newBindings, merge);
}

/** Yeni içe aktarmadaki bağlar (kemik adlarıyla), katman kimliğine göre. */
function bindingsOf(layer: Layer): (id: Id) => { bone: string | null; flex: boolean } {
  if (layer.type !== "bone") return () => ({ bone: null, flex: false });
  const names = new Map(layer.bones.map((b) => [b.id, b.name]));
  return (id) => {
    const rigid = layer.layerBindings?.[id];
    return {
      bone: rigid === undefined ? null : (names.get(rigid) ?? null),
      flex: layer.flexiBindings?.[id] !== undefined,
    };
  };
}

/** Yeni katmanları, kemik adı eşleşen kemiklere bağlar (kök kemik katmanıysa). */
function bindAdded(root: Layer, merge: Merge): Layer {
  if (root.type !== "bone" || merge.bindings.size === 0) return root;
  const byName = new Map(root.bones.map((b) => [b.name, b.id]));
  const layerBindings = { ...(root.layerBindings ?? {}) };
  const flexiBindings: Record<Id, readonly Id[] | null> = { ...(root.flexiBindings ?? {}) };
  for (const [id, binding] of merge.bindings) {
    if (binding.flex) {
      flexiBindings[id] = null;
      continue;
    }
    const bone = binding.bone === null ? undefined : byName.get(binding.bone);
    if (bone !== undefined) layerBindings[id] = bone;
  }
  const rig: BoneLayer = { ...root, layerBindings, flexiBindings };
  return rig;
}

/**
 * `targetId` katmanını (daha önce içe aktarılmış kök) yeni içe aktarma sonucuyla günceller.
 * Hedef bulunamazsa ya da kapsayıcı değilse `null`.
 */
export function reimportPsd(
  doc: KareDocument,
  targetId: Id,
  fresh: PsdImport,
  fileName: string,
): Reimport | null {
  const merge: Merge = { updated: 0, added: [], missing: [], bindings: new Map() };
  let found = false;
  const layers = mapLayer(doc.layers, targetId, (old) => {
    const oldKids = childrenOf(old);
    if (!oldKids) return old;
    found = true;
    const next = mergeChildren(oldKids, fresh.layer.children, bindingsOf(fresh.layer), merge);
    return bindAdded({ ...old, children: next } as Layer, merge);
  });
  if (!found) return null;
  return {
    command: patchDocument(doc, `Reimport ${fileName}`, { layers }),
    report: { updated: merge.updated, added: merge.added, missing: merge.missing },
  };
}

/** Raporun tek satırlık özeti (bildirim ve pencere için). */
export function reportText(report: ReimportReport): string[] {
  const lines = [
    report.updated === 1
      ? t("{n} picture updated", { n: report.updated })
      : t("{n} pictures updated", { n: report.updated }),
  ];
  if (report.added.length > 0) lines.push(t("added: {names}", { names: report.added.join(", ") }));
  if (report.missing.length > 0) {
    lines.push(t("no longer in the file (kept): {names}", { names: report.missing.join(", ") }));
  }
  return lines;
}
