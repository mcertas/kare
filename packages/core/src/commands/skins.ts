import type { Command } from "../command";
import type { KareDocument, Layer, Skin } from "../document";
import { createId, type Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { switchChildAt } from "../scene";
import { activeSkinOf, isSkinnable, switchesInside, type SkinnableLayer } from "../skins";

// Kostüm komutları (v2.12). Kostümler kemik ya da grup katmanında durur; etkin kostüm
// canlandırılmaz (bütün animasyon boyunca aynı).

function skinnable(doc: KareDocument, id: Id): SkinnableLayer {
  const layer = findLayer(doc, id);
  if (!layer || !isSkinnable(layer)) throw new Error(`Not a group or bone layer: ${id}`);
  return layer;
}

/** Katmanın kostüm alanlarını değiştiren komut; boş liste ve etkin kostüm kayıttan silinir. */
function editSkins(
  doc: KareDocument,
  id: Id,
  label: string,
  edit: (layer: SkinnableLayer) => { skins: readonly Skin[]; activeSkin: Id | undefined },
): Command {
  const before = doc.layers;
  const after = mapLayer(before, id, (layer: Layer) => {
    if (!isSkinnable(layer)) return layer;
    const { skins, activeSkin } = edit(layer);
    const { skins: _s, activeSkin: _a, ...rest } = layer;
    void _s;
    void _a;
    const active = activeSkin !== undefined && skins.some((s) => s.id === activeSkin);
    return {
      ...rest,
      ...(skins.length > 0 ? { skins } : {}),
      ...(active ? { activeSkin } : {}),
    } as SkinnableLayer;
  });
  const withLayers = (layers: readonly Layer[]) => (d: KareDocument) => ({ ...d, layers });
  return { label, apply: withLayers(after), revert: withLayers(before) };
}

/**
 * Yeni kostüm: içerideki switch'lerin `frame` karesinde görünen alt katmanları. İlk kostüm
 * bütün switch'leri alır; sonrakiler var olan kostümlerin kumanda ettiği switch'leri (yeni
 * switch'ler Add to skins ile eklenir). Yeni kostüm etkin olur.
 */
export function addSkin(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  name?: string,
): { command: Command; skinId: Id } {
  const layer = skinnable(doc, layerId);
  const existing = layer.skins ?? [];
  const controlled = new Set(existing.flatMap((s) => Object.keys(s.choices)));
  const choices: Record<Id, Id> = {};
  for (const sw of switchesInside(layer)) {
    if (existing.length > 0 && !controlled.has(sw.id)) continue;
    const shown = switchChildAt(doc, sw, frame);
    if (shown !== null) choices[sw.id] = shown;
  }
  const skin: Skin = {
    id: createId("skin"),
    name: name ?? `Skin ${existing.length + 1}`,
    choices,
  };
  return {
    command: editSkins(doc, layerId, "New skin", () => ({
      skins: [...existing, skin],
      activeSkin: skin.id,
    })),
    skinId: skin.id,
  };
}

/** Etkin kostümü seçer; `null`: kostüm yok, switch'ler kendi anahtarlarıyla. */
export function setActiveSkin(doc: KareDocument, layerId: Id, skinId: Id | null): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Change skin", (layer) => ({
    skins: layer.skins ?? [],
    activeSkin: skinId ?? undefined,
  }));
}

export function renameSkin(doc: KareDocument, layerId: Id, skinId: Id, name: string): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Rename skin", (layer) => ({
    skins: (layer.skins ?? []).map((s) => (s.id === skinId ? { ...s, name } : s)),
    activeSkin: layer.activeSkin,
  }));
}

/** Kostümü siler; etkin olan silinirse kostüm kalmaz (switch'ler kendi anahtarlarına döner). */
export function deleteSkin(doc: KareDocument, layerId: Id, skinId: Id): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Delete skin", (layer) => ({
    skins: (layer.skins ?? []).filter((s) => s.id !== skinId),
    activeSkin: layer.activeSkin === skinId ? undefined : layer.activeSkin,
  }));
}

/** Kostümde switch'in göstereceği alt katmanı değiştirir. */
export function setSkinChoice(
  doc: KareDocument,
  layerId: Id,
  skinId: Id,
  switchId: Id,
  childId: Id,
): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Change skin drawing", (layer) => ({
    skins: (layer.skins ?? []).map((s) =>
      s.id === skinId ? { ...s, choices: { ...s.choices, [switchId]: childId } } : s,
    ),
    activeSkin: layer.activeSkin,
  }));
}

/**
 * Switch'i katmanın bütün kostümlerine alır: hepsinde şimdi `childId` görünür (sonra her
 * kostümde ayrı seçilir).
 */
export function addSwitchToSkins(
  doc: KareDocument,
  layerId: Id,
  switchId: Id,
  childId: Id,
): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Add switch to skins", (layer) => ({
    skins: (layer.skins ?? []).map((s) => ({
      ...s,
      choices: { ...s.choices, [switchId]: childId },
    })),
    activeSkin: layer.activeSkin,
  }));
}

/** Switch'i katmanın kostümlerinden çıkarır; switch yeniden kendi anahtarlarını izler. */
export function removeSwitchFromSkins(doc: KareDocument, layerId: Id, switchId: Id): Command {
  skinnable(doc, layerId);
  return editSkins(doc, layerId, "Remove switch from skins", (layer) => ({
    skins: (layer.skins ?? []).map((s) => {
      const { [switchId]: _gone, ...choices } = s.choices;
      void _gone;
      return { ...s, choices };
    }),
    activeSkin: layer.activeSkin,
  }));
}

/**
 * Kostüm seçimlerinde `from` katman kimliğini `to` ile değiştirir (switch'in alt katmanı warp
 * katmanıyla sarılınca ya da sembole çevrilince kostüm onu göstermeye devam etsin).
 */
export function renameInSkins(layers: readonly Layer[], from: Id, to: Id): readonly Layer[] {
  const swap = (id: Id) => (id === from ? to : id);
  const walk = (list: readonly Layer[]): readonly Layer[] => {
    let changed = false;
    const out = list.map((layer) => {
      let next: Layer = layer;
      if (isSkinnable(layer) && layer.skins?.some((s) => Object.values(s.choices).includes(from))) {
        next = {
          ...layer,
          skins: layer.skins.map((s) => ({
            ...s,
            choices: Object.fromEntries(Object.entries(s.choices).map(([k, v]) => [k, swap(v)])),
          })),
        };
      }
      if ("children" in next) {
        const children = walk(next.children);
        if (children !== next.children) next = { ...next, children } as Layer;
      }
      if (next !== layer) changed = true;
      return next;
    });
    return changed ? out : list;
  };
  return walk(layers);
}

/**
 * Kostüm seçimlerindeki switch ve alt katman kimliklerini yenilerine taşır (kopyalama).
 * Kostüm kimlikleri katmanın içinde tekildir; kopyada aynı kalır (etkin kostüm de).
 */
export function remapSkins(skins: readonly Skin[], map: ReadonlyMap<Id, Id>): Skin[] {
  return skins.map((s) => ({
    ...s,
    choices: Object.fromEntries(
      Object.entries(s.choices).map(([k, v]) => [map.get(k) ?? k, map.get(v) ?? v]),
    ),
  }));
}

/** Dokümanın, `layerId` katmanında `skinId` kostümü etkin kopyası (dışa aktarma için). */
export function withActiveSkin(doc: KareDocument, layerId: Id, skinId: Id | null): KareDocument {
  const layer = findLayer(doc, layerId);
  if (!layer || !isSkinnable(layer)) return doc;
  if ((activeSkinOf(layer)?.id ?? null) === skinId) return doc;
  return setActiveSkin(doc, layerId, skinId).apply(doc);
}

/** Kostümü olan bütün katmanlar (dışa aktarma ve oyun çıktısı için), ağaç sırasıyla. */
export function skinnedLayers(doc: KareDocument): SkinnableLayer[] {
  const out: SkinnableLayer[] = [];
  const walk = (layers: readonly Layer[]) => {
    for (const layer of layers) {
      if (isSkinnable(layer) && (layer.skins?.length ?? 0) > 0) out.push(layer);
      if ("children" in layer) walk(layer.children);
    }
  };
  walk(doc.layers);
  return out;
}
