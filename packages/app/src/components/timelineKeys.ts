// Zaman çizelgesinin anahtar yardımcıları (Timeline.tsx'ten ayrıldı): katman zamanıyla satırların
// anahtar kareleri ve bir karedeki anahtarlar.

import {
  channelKey,
  channelOwners,
  getChannel,
  layerTimeMap,
  type KareDocument,
  type KeyRef,
  type LayerTimeMap,
} from "@kare/core";

import { type Row } from "./timelineRows";

/** Kanalın katman zamanı (katman zamanı kaydırılmışsa anahtarlar ana zamanda başka yerde). */
export type TimeOf = (ref: KeyRef["channel"]) => LayerTimeMap;

export function timeLookup(doc: KareDocument): TimeOf {
  const owners = channelOwners(doc);
  const maps = new Map<string | null, LayerTimeMap>();
  return (ref) => {
    const owner = owners.get(channelKey(ref)) ?? null;
    let map = maps.get(owner);
    if (!map) {
      map = layerTimeMap(doc, owner);
      maps.set(owner, map);
    }
    return map;
  };
}

/** Kesirli ana zaman yerlerini karşılaştırmak için. */
export const place = (frame: number) => Math.round(frame * 1000) / 1000;

/** Satırdaki anahtarların ana zamandaki yerleri (sıralı, tekil). */
export function rowFrames(doc: KareDocument, row: Row, timeOf: TimeOf): number[] {
  const frames = new Set<number>();
  for (const ref of row.channels) {
    const time = timeOf(ref);
    for (const key of getChannel(doc.animation, ref)?.keys ?? []) {
      frames.add(place(time.toGlobal(key.frame)));
    }
  }
  return [...frames].sort((a, b) => a - b);
}

/** Satırda ana zamanın `frame` yerindeki anahtarlar (kendi karelerinde). */
export function rowKeysAt(doc: KareDocument, row: Row, frame: number, timeOf: TimeOf): KeyRef[] {
  return row.channels.flatMap((channel) => {
    const time = timeOf(channel);
    const key = getChannel(doc.animation, channel)?.keys.find(
      (k) => place(time.toGlobal(k.frame)) === frame,
    );
    return key ? [{ channel, frame: key.frame }] : [];
  });
}
