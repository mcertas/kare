import { channelValue } from "./animation";
import type { Animation, BoneLayer, Channel, GroupLayer, Layer, WarpLayer } from "./document";
import type { Id } from "./ids";

// Canlandırılmış çizim sırası (v2.12). Grup, kemik ve warp katmanında alt katmanların ön/arka
// sırası karede değişebilir (kol gövdenin önüne geçer). Kanal değeri alt katman kimlikleridir,
// alttan üste, boşlukla ayrılmış: kimliklerde boşluk olmaz.

/** Çizim sırası canlandırılabilen katmanlar. */
export type OrderableLayer = GroupLayer | BoneLayer | WarpLayer;

export function isOrderable(layer: Layer): layer is OrderableLayer {
  return layer.type === "group" || layer.type === "bone" || layer.type === "warp";
}

/** Kimlik listesini kanal değerine çevirir. */
export function encodeOrder(ids: readonly Id[]): string {
  return ids.join(" ");
}

/** Kanal değerinden kimlik listesi. */
export function decodeOrder(value: string): Id[] {
  return value.split(" ").filter((id) => id.length > 0);
}

/**
 * Alt katmanları kanal değerindeki sıraya dizer. Değerde geçen katmanlar kendi aralarında o
 * sırayla, değerde geçmeyenler (sonradan eklenenler) yerlerinde kalır: değerde geçenlerin
 * işgal ettiği yerler değerdeki sırayla doldurulur. Böylece katman eklemek ya da silmek eski
 * anahtarları bozmaz.
 */
export function applyOrder<T extends { readonly id: Id }>(
  children: readonly T[],
  value: string,
): readonly T[] {
  const byId = new Map(children.map((c) => [c.id, c]));
  const seen = new Set<Id>();
  const listed: T[] = [];
  for (const id of decodeOrder(value)) {
    const child = byId.get(id);
    if (child && !seen.has(id)) {
      seen.add(id);
      listed.push(child);
    }
  }
  if (listed.length < 2) return children;
  let next = 0;
  let changed = false;
  const out = children.map((child) => {
    if (!seen.has(child.id)) return child;
    const placed = listed[next++] ?? child;
    if (placed !== child) changed = true;
    return placed;
  });
  return changed ? out : children;
}

/** Katmanın çizim sırası kanalı; canlandırma kapalıysa `undefined`. */
export function activeOrderChannel(
  layer: Layer,
  animation: Animation,
): Channel<string> | undefined {
  if (!isOrderable(layer) || layer.animatedOrder !== true) return undefined;
  return animation.layerOrder?.[layer.id];
}

/**
 * Alt katmanlar `frame` (katmanın kendi karesi) karesindeki çizim sırasıyla, alttan üste.
 * Maskeli grupta en alttaki (maske) katman yerinde kalır.
 */
export function childrenAt(layer: Layer, animation: Animation, frame: number): readonly Layer[] {
  if (!("children" in layer)) return [];
  const channel = activeOrderChannel(layer, animation);
  const value = channel && channelValue(channel, frame);
  if (value === undefined) return layer.children;
  if (layer.type === "group" && layer.mask) {
    const [mask, ...rest] = layer.children;
    if (!mask) return layer.children;
    const ordered = applyOrder(rest, value);
    return ordered === rest ? layer.children : [mask, ...ordered];
  }
  return applyOrder(layer.children, value);
}

/** Çizim sırası kanallarından silinen katmanlarınkini çıkarır; hiç kalmazsa alan da kalkar. */
export function withoutLayerOrder(animation: Animation, layerIds: Iterable<Id>): Animation {
  const all = animation.layerOrder;
  if (!all) return animation;
  const omit = new Set(layerIds);
  const entries = Object.entries(all).filter(([id]) => !omit.has(id));
  if (entries.length === Object.keys(all).length) return animation;
  if (entries.length > 0) return { ...animation, layerOrder: Object.fromEntries(entries) };
  const { layerOrder: _removed, ...rest } = animation;
  void _removed;
  return rest;
}

/**
 * Çizim sırası değerlerinde `from` kimliğini `to` ile değiştirir (katman başka bir katmanla
 * sarılınca ya da sembole çevrilince sıradaki yeri korunsun).
 */
export function renameInLayerOrder(animation: Animation, from: Id, to: Id): Animation {
  const all = animation.layerOrder;
  if (!all) return animation;
  let changed = false;
  const next: Record<Id, Channel<string>> = {};
  for (const [id, channel] of Object.entries(all)) {
    if (!channel.keys.some((k) => decodeOrder(k.value).includes(from))) {
      next[id] = channel;
      continue;
    }
    changed = true;
    next[id] = {
      ...channel,
      keys: channel.keys.map((k) => ({
        ...k,
        value: encodeOrder(decodeOrder(k.value).map((v) => (v === from ? to : v))),
      })),
    };
  }
  return changed ? { ...animation, layerOrder: next } : animation;
}

/** Kanalın değerlerindeki kimlikleri `map` ile yenilerine taşır (yapıştırma, kütüphane). */
export function remapOrderChannel(
  channel: Channel<string>,
  map: ReadonlyMap<Id, Id>,
): Channel<string> {
  return {
    ...channel,
    keys: channel.keys.map((k) => ({
      ...k,
      value: encodeOrder(decodeOrder(k.value).map((id) => map.get(id) ?? id)),
    })),
  };
}
