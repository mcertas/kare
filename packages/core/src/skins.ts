import type { BoneLayer, GroupLayer, KareDocument, Layer, Skin, SwitchLayer } from "./document";
import type { Id } from "./ids";
import { locateLayer } from "./layers";

// Kostümler (v2.12, Spine'daki skin). Bir karakter (grup ya da kemik katmanı) birden çok
// kostüm taşır; her kostüm içerideki switch katmanlarından hangisinin hangi çizimi
// göstereceğini söyler. Etkin kostümün seçtiği switch, anahtarlarını, kemik sürücüsünü ve kemik
// setini değil kostümü izler. Kostümün seçmediği switch'ler her zamanki gibi çalışır (ör.
// ağız şekilleri).

/** Kostüm taşıyabilen katmanlar. */
export type SkinnableLayer = GroupLayer | BoneLayer;

export function isSkinnable(layer: Layer): layer is SkinnableLayer {
  return layer.type === "group" || layer.type === "bone";
}

/** Katmanın etkin kostümü; yoksa `undefined`. */
export function activeSkinOf(layer: Layer): Skin | undefined {
  if (!isSkinnable(layer) || layer.activeSkin === undefined) return undefined;
  return layer.skins?.find((s) => s.id === layer.activeSkin);
}

/**
 * Üst katmanlardan gelen kostüm seçimlerine bu katmanın etkin kostümünü ekler (içteki kostüm
 * dıştakini ezer). Değişiklik yoksa aynı nesneyi döndürür.
 */
export function withSkinChoices(inherited: ReadonlyMap<Id, Id>, layer: Layer): ReadonlyMap<Id, Id> {
  const skin = activeSkinOf(layer);
  if (!skin) return inherited;
  const entries = Object.entries(skin.choices);
  if (entries.length === 0) return inherited;
  const out = new Map(inherited);
  for (const [switchId, childId] of entries) out.set(switchId, childId);
  return out;
}

/**
 * Switch'in kostümden gelen alt katmanı: en içteki, etkin kostümü bu switch'i seçen üst
 * katmanınki. Seçilen katman switch'in içinde değilse (silinmiş) `undefined`.
 */
export function skinChoiceFor(doc: KareDocument, switchId: Id): Id | undefined {
  const owner = skinOwnerFor(doc, switchId);
  return owner?.childId;
}

/** Switch'i kumanda eden kostüm ve sahibi; yoksa `undefined`. */
export function skinOwnerFor(
  doc: KareDocument,
  switchId: Id,
): { layer: SkinnableLayer; skin: Skin; childId: Id } | undefined {
  const location = locateLayer(doc.layers, switchId);
  if (location?.layer.type !== "switch") return undefined;
  const children = location.layer.children;
  for (const ancestor of [...location.ancestors].reverse()) {
    if (!isSkinnable(ancestor)) continue;
    const skin = activeSkinOf(ancestor);
    const childId = skin?.choices[switchId];
    if (skin && childId !== undefined && children.some((c) => c.id === childId)) {
      return { layer: ancestor, skin, childId };
    }
  }
  return undefined;
}

/** Katmanın içindeki bütün switch katmanları (iç içe olanlar dahil), ağaç sırasıyla. */
export function switchesInside(layer: Layer): SwitchLayer[] {
  const out: SwitchLayer[] = [];
  const walk = (layers: readonly Layer[]) => {
    for (const l of layers) {
      if (l.type === "switch") out.push(l);
      if ("children" in l) walk(l.children);
    }
  };
  if ("children" in layer) walk(layer.children);
  return out;
}

/**
 * Switch'i kostümlerine alabilecek en yakın üst katman: kostümü olan en içteki grup ya da kemik
 * katmanı. Hiçbirinde kostüm yoksa `undefined`.
 */
export function skinHolderFor(doc: KareDocument, switchId: Id): SkinnableLayer | undefined {
  const location = locateLayer(doc.layers, switchId);
  if (!location) return undefined;
  return [...location.ancestors]
    .reverse()
    .find((a): a is SkinnableLayer => isSkinnable(a) && (a.skins?.length ?? 0) > 0);
}

/** Kostüm listesinde bir adın benzersiz hâli ("Skin 2" gibi). */
export function nextSkinName(layer: SkinnableLayer, base = "Skin"): string {
  const names = new Set((layer.skins ?? []).map((s) => s.name));
  for (let n = (layer.skins?.length ?? 0) + 1; ; n++) {
    const name = `${base} ${n}`;
    if (!names.has(name)) return name;
  }
}
