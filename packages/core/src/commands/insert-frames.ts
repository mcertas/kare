import {
  channelOwners,
  channelKey,
  getChannel,
  layerChannelRefs,
  withChannel,
  type ChannelRef,
  type ChannelValue,
} from "../animation";
import type { Command } from "../command";
import { CAMERA_PROPERTIES, type Channel, type KareDocument } from "../document";
import { FIRST_FRAME, lastFrame } from "../frames";
import { flattenLayers, layerTimeMap } from "../layers";
import { patchDocument } from "./animation";

/**
 * Zaman çizelgesine kare ekler (`count` > 0) ya da çıkarır (`count` < 0, ADR 0084). Ekleme:
 * `frame` ve sonrasındaki her anahtar, işaretçi, klip ve ses `count` kare sağa gider; aradaki
 * kareler öncekini tutar ya da geçişi uzatır. Çıkarma: `frame`'den başlayan kareler
 * anahtarlarıyla silinir, sonrası sola gelir. Süre de değişir. Kamera ve bütün katmanlar
 * birlikte kayar; aksiyonların ve sembollerin kendi zaman çizelgeleri değişmez.
 */
export function insertFrames(doc: KareDocument, frame: number, count: number): Command {
  const at = Math.max(FIRST_FRAME, Math.round(frame));
  const last = lastFrame(doc.meta);
  // En az bir kare kalır; olmayan kare çıkarılmaz.
  const n = count >= 0 ? Math.round(count) : -Math.min(Math.round(-count), last - at + 1, last - 1);
  const label = n >= 0 ? "Insert frames" : "Remove frames";
  if (n === 0) return patchDocument(doc, label, {});
  const cut = n < 0 ? at - n : at;
  /** Ana zamandaki yeni yer; silinen karedeyse `null`. */
  const shift = (f: number): number | null => (f < at ? f : f < cut ? null : f + n);
  /** Yok olmayıp çıkarılan bölümün başına çekilenler (işaretçi silinir; ses ve klip kalır). */
  const pull = (f: number) => shift(f) ?? at;

  const refs: ChannelRef[] = [
    ...flattenLayers(doc.layers).flatMap(({ layer }) => layerChannelRefs(doc, layer)),
    ...CAMERA_PROPERTIES.flatMap((property) =>
      doc.animation.camera?.[property] ? [{ kind: "camera" as const, property }] : [],
    ),
  ];
  const owners = channelOwners(doc);
  let animation = doc.animation;
  for (const ref of refs) {
    const channel = getChannel(animation, ref) as Channel<ChannelValue> | undefined;
    if (!channel) continue;
    // Zamanı kaydırılmış katmanın anahtarları ana zamandaki yerine göre kayar.
    const time = layerTimeMap(doc, owners.get(channelKey(ref)) ?? null);
    const keys = channel.keys.flatMap((k) => {
      const to = shift(time.toGlobal(k.frame));
      if (to === null) return [];
      return [{ ...k, frame: time.shifted ? Math.max(0, Math.round(time.toLocal(to))) : to }];
    });
    // Bütün anahtarlar silinen bölümdeyse son görünen değer tek anahtar olarak kalır.
    const kept = keys.length > 0 ? keys : channel.keys.slice(-1).map((k) => ({ ...k, frame: 0 }));
    const unique = kept.filter((k, i) => kept[i + 1]?.frame !== k.frame);
    animation = withChannel(animation, ref, { ...channel, keys: unique });
  }
  return patchDocument(doc, label, {
    animation,
    meta: { ...doc.meta, duration: Math.max(FIRST_FRAME, last + n) },
    markers: doc.markers.flatMap((m) => {
      const to = shift(m.frame);
      return to === null ? [] : [{ ...m, frame: to }];
    }),
    audio: doc.audio.map((a) => ({ ...a, startFrame: pull(a.startFrame) })),
    ...(doc.clips ? { clips: doc.clips.map((c) => ({ ...c, start: pull(c.start) })) } : {}),
  });
}
