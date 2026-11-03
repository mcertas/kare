import { upsertKey, withChannel } from "../animation";
import type { Command } from "../command";
import type { AudioTrack, Channel, KareDocument, Marker } from "../document";
import { createId, type Id } from "../ids";
import { findLayer } from "../layers";
import { activeSwitchChild } from "../scene";
import { patchDocument } from "./animation";

// Ses izleri ve zaman çizelgesi işaretçileri.

export function createAudioTrack(
  name: string,
  src: string,
  values: Partial<Omit<AudioTrack, "id" | "name" | "src">> = {},
): AudioTrack {
  return { id: createId("aud"), name, src, startFrame: 0, volume: 1, muted: false, ...values };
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

export type MarkerPatch = Partial<Pick<Marker, "frame" | "label" | "note">>;

export function updateMarker(
  doc: KareDocument,
  id: Id,
  patch: MarkerPatch,
  label = "Edit marker",
): Command {
  if (!doc.markers.some((m) => m.id === id)) throw new Error(`Marker not found: ${id}`);
  const markers = doc.markers.map((m) =>
    m.id === id ? { ...m, ...patch, frame: Math.max(0, Math.round(patch.frame ?? m.frame)) } : m,
  );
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
