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

/**
 * Seçime ekleme/çıkarma kipi: Shift, Ctrl veya (Mac) Cmd basılıyken tık ve kutu seçimi mevcut
 * seçimi korur. Windows'ta çoklu seçimin yaygın alışkanlığı Ctrl+tık'tır (v2.26.1).
 */
export function isAdditive(e: {
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}): boolean {
  return e.shiftKey || e.ctrlKey || e.metaKey;
}

/**
 * Bir anahtar işaretine (bir veya birkaç anahtar) tıklanınca yeni seçim. Ekleme kipinde işaret
 * seçiliyse çıkarılır, değilse eklenir; değilse seçili bir işarete tıklamak seçimi korur (birlikte
 * sürüklemek için), seçili olmayana tıklamak yalnızca onu seçer.
 */
export function clickKeySelection(
  selection: readonly KeyRef[],
  refs: readonly KeyRef[],
  additive: boolean,
  idOf: (ref: KeyRef) => string,
): Map<string, KeyRef> {
  const next = new Map(selection.map((r) => [idOf(r), r]));
  const allSelected = refs.every((r) => next.has(idOf(r)));
  if (additive) {
    for (const ref of refs) {
      if (allSelected) next.delete(idOf(ref));
      else next.set(idOf(ref), ref);
    }
    return next;
  }
  return allSelected ? next : new Map(refs.map((r) => [idOf(r), r]));
}

/** Verilen kanalların, ana zamanda `from` karesinden sonraki (dahil) bütün anahtarları. */
export function channelKeysFrom(
  doc: KareDocument,
  channels: readonly KeyRef["channel"][],
  from: number,
  timeOf: TimeOf,
): KeyRef[] {
  return channels.flatMap((channel) => {
    const time = timeOf(channel);
    return (getChannel(doc.animation, channel)?.keys ?? []).flatMap((k) =>
      place(time.toGlobal(k.frame)) >= from ? [{ channel, frame: k.frame }] : [],
    );
  });
}
