import { upsertKey, withChannel } from "../animation";
import type { Command } from "../command";
import type { AudioTrack, Channel, KareDocument, Marker } from "../document";
import { createId, type Id } from "../ids";
import { findLayer } from "../layers";
import { activeSwitchChild } from "../scene";
import { mouthLayers, type Mouth, type MouthCue } from "../phonemes";
import { patchDocument } from "./animation";
import { lastFrame } from "../frames";

// Ses izleri ve zaman çizelgesi işaretçileri.

export function createAudioTrack(
  name: string,
  src: string,
  values: Partial<Omit<AudioTrack, "id" | "name" | "src">> = {},
): AudioTrack {
  // Ses 1. karede başlar: 0. kare kurulum karesidir, oynatılmaz (v2.27).
  return { id: createId("aud"), name, src, startFrame: 1, volume: 1, muted: false, ...values };
}

export function addAudioTrack(doc: KareDocument, track: AudioTrack): Command {
  return patchDocument(doc, "Import audio", { audio: [...doc.audio, track] });
}

export type AudioPatch = Partial<Pick<AudioTrack, "name" | "startFrame" | "volume" | "muted">>;

export function updateAudioTrack(
  doc: KareDocument,
  id: Id,
  patch: AudioPatch,
  label = "Edit audio",
): Command {
  if (!doc.audio.some((t) => t.id === id)) throw new Error(`Audio track not found: ${id}`);
  const audio = doc.audio.map((t) =>
    t.id === id ? { ...t, ...patch, startFrame: Math.max(0, patch.startFrame ?? t.startFrame) } : t,
  );
  return patchDocument(doc, label, { audio });
}

export function deleteAudioTrack(doc: KareDocument, id: Id): Command {
  return patchDocument(doc, "Delete audio", { audio: doc.audio.filter((t) => t.id !== id) });
}

export function createMarker(frame: number, label = "", note = ""): Marker {
  return { id: createId("mrk"), frame: Math.max(0, Math.round(frame)), label, note };
}

export function addMarker(doc: KareDocument, marker: Marker): Command {
  return patchDocument(doc, "Add marker", { markers: [...doc.markers, marker] });
}

/** `game: null` oyun rolünü kaldırır. */
export type MarkerPatch = Partial<Pick<Marker, "frame" | "label" | "note">> & {
  readonly game?: Marker["game"] | null;
};

export function updateMarker(
  doc: KareDocument,
  id: Id,
  patch: MarkerPatch,
  label = "Edit marker",
): Command {
  if (!doc.markers.some((m) => m.id === id)) throw new Error(`Marker not found: ${id}`);
  const markers = doc.markers.map((m): Marker => {
    if (m.id !== id) return m;
    const { game, ...rest } = patch;
    const { game: oldGame, ...base } = m;
    const nextGame = game === undefined ? oldGame : (game ?? undefined);
    return {
      ...base,
      ...rest,
      frame: Math.max(0, Math.round(patch.frame ?? m.frame)),
      ...(nextGame ? { game: nextGame } : {}),
    };
  });
  return patchDocument(doc, label, { markers });
}

export function deleteMarker(doc: KareDocument, id: Id): Command {
  return patchDocument(doc, "Delete marker", { markers: doc.markers.filter((m) => m.id !== id) });
}

/** Kare sırasına göre işaretçiler (aynı karedekiler eklenme sırasıyla). */
export function sortedMarkers(doc: KareDocument): Marker[] {
  return [...doc.markers].sort((a, b) => a.frame - b.frame);
}

const normalize = (text: string) => text.trim().toLocaleLowerCase("en");

/**
 * El ile ağız senkronu: etiketi switch'in bir alt katmanının adıyla eşleşen (büyük/küçük harf
 * fark etmez) her işaretçinin karesine o alt katmanın anahtarını koyar. Örneğin "AI", "E",
 * "O", "MBP" ağız şekilleri ve sesin üzerinde aynı adlı işaretçiler. Eşleşmeyen işaretçiler
 * atlanır. Kaç anahtar yazıldığını da döndürür.
 */
export function keySwitchFromMarkers(
  doc: KareDocument,
  switchId: Id,
): { command: Command; count: number } {
  const layer = findLayer(doc, switchId);
  if (layer?.type !== "switch") throw new Error(`Switch layer not found: ${switchId}`);
  const byName = new Map(layer.children.map((c) => [normalize(c.name), c.id]));
  const matches = sortedMarkers(doc).flatMap((m) => {
    const childId = byName.get(normalize(m.label));
    return childId ? [{ frame: m.frame, childId }] : [];
  });

  let channel: Channel<Id> | undefined = doc.animation.switches[switchId];
  // Kanal yeni açılıyorsa ilk işaretçiden önce de o ana kadar görünen kalsın.
  const base = activeSwitchChild(layer, { ...doc.animation, switches: {} }, 0);
  if (!channel && base !== null && !matches.some((m) => m.frame === 0)) {
    channel = { keys: [{ frame: 0, value: base, interpolation: "step" }] };
  }
  for (const { frame, childId } of matches) {
    channel = upsertKey(channel, { frame, value: childId, interpolation: "step" });
  }
  const animation =
    matches.length === 0
      ? doc.animation
      : withChannel(doc.animation, { kind: "switch", layerId: switchId }, channel);
  return {
    command: patchDocument(doc, "Lip-sync from markers", { animation }),
    count: matches.length,
  };
}

export interface LevelLipSyncOptions {
  /** Bundan sessiz kareler (en yüksek sese oranla, 0–1) kapalı ağız sayılır. */
  readonly threshold?: number;
  /** Bir ağız şekli en az bu kadar kare kalır (titremeyi önler). */
  readonly minHold?: number;
}

/**
 * Ses yüksekliğinden kare başına ağız şekli: sessiz kareler ilk alt katman (en alttaki,
 * "kapalı"), ses yükseldikçe sıradaki (daha açık) alt katmanlar. `levels` ses başına göre
 * karelerin ses düzeyidir (herhangi bir ölçekte; en yükseğe oranlanır). Sonuç alt katman
 * dizinleridir.
 */
export function mouthIndicesFromLevels(
  levels: readonly number[],
  shapes: number,
  { threshold = 0.12, minHold = 2 }: LevelLipSyncOptions = {},
): number[] {
  if (shapes <= 0) return [];
  const loudest = Math.max(0, ...levels);
  const out: number[] = [];
  let current = 0;
  let held = minHold;
  for (const level of levels) {
    const relative = loudest > 0 ? level / loudest : 0;
    const wanted =
      relative < threshold || shapes === 1
        ? 0
        : Math.min(
            shapes - 1,
            1 + Math.floor(((relative - threshold) / (1 - threshold)) * (shapes - 1)),
          );
    if (wanted !== current && held >= minHold) {
      current = wanted;
      held = 0;
    }
    held++;
    out.push(current);
  }
  return out;
}

/**
 * Otomatik ağız senkronu (ses yüksekliğine göre): sesin kapladığı karelerde switch'in mevcut
 * anahtarları silinir ve ağız şekli değiştikçe anahtar konur. Alt katmanlar alttan üste
 * "kapalı"dan "en açık"a sıralı olmalıdır. Sesin dışındaki anahtarlar korunur.
 */
export function keySwitchFromLevels(
  doc: KareDocument,
  switchId: Id,
  levels: readonly number[],
  startFrame: number,
  options?: LevelLipSyncOptions,
): { command: Command; count: number } {
  const layer = findLayer(doc, switchId);
  if (layer?.type !== "switch") throw new Error(`Switch layer not found: ${switchId}`);
  const children = layer.children.map((c) => c.id);
  const indices = mouthIndicesFromLevels(levels, children.length, options);
  const end = startFrame + indices.length;

  const existing = doc.animation.switches[switchId];
  const base = activeSwitchChild(layer, { ...doc.animation, switches: {} }, 0);
  let channel: Channel<Id> | undefined = existing
    ? { keys: existing.keys.filter((k) => k.frame < startFrame || k.frame >= end) }
    : startFrame > 0 && base !== null
      ? { keys: [{ frame: 0, value: base, interpolation: "step" }] }
      : undefined;
  let count = 0;
  let previous: number | null = null;
  indices.forEach((index, i) => {
    if (index === previous) return;
    previous = index;
    const value = children[index];
    if (value === undefined) return;
    channel = upsertKey(channel, { frame: startFrame + i, value, interpolation: "step" });
    count++;
  });
  // Sesten sonra, önceden orada anahtar yoksa, ses başlamadan önceki şekle dön.
  const after = existing?.keys.find((k) => k.frame >= end);
  if (count > 0 && !after && end <= lastFrame(doc.meta) && base !== null) {
    channel = upsertKey(channel, { frame: end, value: base, interpolation: "step" });
  }
  const animation =
    count === 0
      ? doc.animation
      : withChannel(doc.animation, { kind: "switch", layerId: switchId }, channel);
  return { command: patchDocument(doc, "Lip-sync from audio", { animation }), count };
}

/** Bulunmayan ağız şeklinin yerine denenecekler (en yakın görünüşler). */
const MOUTH_FALLBACK: Readonly<Partial<Record<Mouth, readonly Mouth[]>>> = {
  rest: ["MBP", "etc"],
  MBP: ["rest", "etc"],
  WQ: ["U", "O"],
  U: ["WQ", "O"],
  O: ["U", "AI"],
  E: ["etc", "AI"],
  AI: ["E", "O"],
  L: ["etc", "E"],
  FV: ["etc", "MBP"],
  etc: ["E", "AI"],
};

/**
 * Zamanlanmış ağız şekillerini switch'e anahtarlar (fonem lip sync). Ağızlar alt katman
 * adlarıyla eşleşir (Preston Blair adları ya da eş anlamlıları); olmayan şekil yakın bir
 * şekille değişir, o da yoksa atlanır. `startFrame`'den itibaren işaretlerin kapladığı
 * aralıktaki eski anahtarlar silinir.
 */
export function keySwitchFromCues(
  doc: KareDocument,
  switchId: Id,
  cues: readonly MouthCue[],
  startFrame: number,
  label = "Lip-sync",
): { command: Command; count: number; missing: Mouth[] } {
  const layer = findLayer(doc, switchId);
  if (layer?.type !== "switch") throw new Error(`Switch layer not found: ${switchId}`);
  const mouths = mouthLayers(layer.children);
  const missing = new Set<Mouth>();
  const childFor = (mouth: Mouth): Id | undefined => {
    const direct = mouths.get(mouth);
    if (direct) return direct;
    missing.add(mouth);
    for (const other of MOUTH_FALLBACK[mouth] ?? []) {
      const id = mouths.get(other);
      if (id) return id;
    }
    return undefined;
  };
  const keyed = cues.flatMap((cue) => {
    const value = childFor(cue.mouth);
    return value ? [{ frame: startFrame + cue.frame, value }] : [];
  });
  if (keyed.length === 0) {
    return { command: patchDocument(doc, label, {}), count: 0, missing: [...missing] };
  }
  const first = keyed[0]?.frame ?? startFrame;
  const last = keyed.at(-1)?.frame ?? startFrame;
  const existing = doc.animation.switches[switchId];
  const base = activeSwitchChild(layer, { ...doc.animation, switches: {} }, 0);
  let channel: Channel<Id> | undefined = existing
    ? { keys: existing.keys.filter((k) => k.frame < first || k.frame > last) }
    : first > 0 && base !== null
      ? { keys: [{ frame: 0, value: base, interpolation: "step" }] }
      : undefined;
  let count = 0;
  let previous: Id | null = null;
  for (const { frame, value } of keyed) {
    if (value === previous) continue;
    previous = value;
    channel = upsertKey(channel, { frame, value, interpolation: "step" });
    count++;
  }
  const animation = withChannel(doc.animation, { kind: "switch", layerId: switchId }, channel);
  return { command: patchDocument(doc, label, { animation }), count, missing: [...missing] };
}
