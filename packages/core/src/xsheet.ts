import { layerChannelRefs, getChannel } from "./animation";
import type { KareDocument, Layer } from "./document";
import type { Id } from "./ids";
import { layerTimeMap } from "./layers";
import { activeRasterDrawing, switchChildAt } from "./scene";
import { lastFrame } from "./frames";

// Pozlama tablosu (X-sheet, v2.23): her satır bir kare, her sütun bir katman. Çizim sütunları
// (switch ve raster) hangi çizimin hangi karede göründüğünü, anahtar sütunları anahtarlı kareleri
// gösterir. Kağıttaki gibi çizim yalnızca değiştiği karede yazılır, sonrası tutma çizgisidir.

/** Bir hücre: yeni çizim (adıyla), önceki çizimin devamı, anahtar ya da boş. */
export type ExposureCell =
  | { readonly kind: "drawing"; readonly name: string }
  | { readonly kind: "hold" }
  | { readonly kind: "key" }
  | { readonly kind: "empty" };

export interface ExposureColumn {
  readonly id: Id;
  readonly name: string;
  /** `drawings`: switch ya da raster katmanı; `keys`: anahtarları olan öteki katmanlar. */
  readonly kind: "drawings" | "keys";
  /** İç içe derinlik (grupların içindekiler için). */
  readonly depth: number;
  /** Kare başına bir hücre, 0'dan süre − 1'e. */
  readonly cells: readonly ExposureCell[];
}

export interface ExposureSheet {
  readonly frames: number;
  readonly fps: number;
  readonly columns: readonly ExposureColumn[];
  /** Kare başına işaretçi etiketleri ve notları ("Action" sütunu); yoksa boş metin. */
  readonly action: readonly string[];
  /** Kare başına başlayan seslerin adları ("Sound" sütunu); yoksa boş metin. */
  readonly sound: readonly string[];
}

/** Çizim sütunu: her karede görünen çizimin adı, değişmediği karelerde tutma. */
function drawingCells(doc: KareDocument, layer: Layer, frames: number): ExposureCell[] | null {
  if (layer.type !== "switch" && layer.type !== "raster") return null;
  const time = layerTimeMap(doc, layer.id);
  const nameOf = (id: Id | null): string | null => {
    if (id === null) return null;
    if (layer.type === "switch") return layer.children.find((c) => c.id === id)?.name ?? null;
    const index = layer.drawings.findIndex((d) => d.id === id);
    return index === -1 ? null : String(index + 1);
  };
  const cells: ExposureCell[] = [];
  let previous: string | null | undefined;
  for (let frame = 0; frame < frames; frame++) {
    const local = time.shifted ? time.toLocal(frame) : frame;
    const id =
      layer.type === "switch"
        ? switchChildAt(doc, layer, local)
        : activeRasterDrawing(layer, doc.animation, local);
    const name = nameOf(id);
    if (name === null) cells.push({ kind: "empty" });
    else if (name === previous) cells.push({ kind: "hold" });
    else cells.push({ kind: "drawing", name });
    previous = name;
  }
  return cells;
}

/** Anahtar sütunu: katmanın (ve kemiklerinin, noktalarının) anahtarlarının ana zamandaki kareleri. */
function keyCells(doc: KareDocument, layer: Layer, frames: number): ExposureCell[] | null {
  const time = layerTimeMap(doc, layer.id);
  const keyed = new Set<number>();
  for (const ref of layerChannelRefs(doc, layer)) {
    if (ref.kind === "switch" && (layer.type === "switch" || layer.type === "raster")) continue;
    for (const key of getChannel(doc.animation, ref)?.keys ?? []) {
      keyed.add(Math.round(time.shifted ? time.toGlobal(key.frame) : key.frame));
    }
  }
  if (keyed.size === 0) return null;
  return Array.from({ length: frames }, (_, frame) =>
    keyed.has(frame) ? { kind: "key" as const } : { kind: "empty" as const },
  );
}

/**
 * Dokümanın pozlama tablosu. Sütunlar katman panelindeki sırayla (üstteki önce); anahtarı ya da
 * çizimi olmayan katmanlar ve switch katmanlarının içindeki çizimler sütun olmaz.
 */
export function exposureSheet(doc: KareDocument): ExposureSheet {
  // 0. kare (kurulum) ve 1..süre.
  const frames = lastFrame(doc.meta) + 1;
  const columns: ExposureColumn[] = [];
  const visit = (layers: readonly Layer[], depth: number) => {
    for (const layer of [...layers].reverse()) {
      const drawings = drawingCells(doc, layer, frames);
      if (drawings) {
        columns.push({ id: layer.id, name: layer.name, kind: "drawings", depth, cells: drawings });
        // Çizimlerin kendi anahtarları (ör. ağız çiziminde kıpırdama) ayrı sütun olmaz.
        continue;
      }
      const keys = keyCells(doc, layer, frames);
      if (keys) columns.push({ id: layer.id, name: layer.name, kind: "keys", depth, cells: keys });
      if ("children" in layer) visit(layer.children, depth + 1);
    }
  };
  visit(doc.layers, 0);

  const action = Array.from({ length: frames }, () => "");
  for (const marker of doc.markers) {
    if (marker.frame < 0 || marker.frame >= frames) continue;
    const text = [marker.label, marker.note].filter((s) => s.trim() !== "").join(": ");
    action[marker.frame] = action[marker.frame] ? `${action[marker.frame]}; ${text}` : text;
  }
  const sound = Array.from({ length: frames }, () => "");
  for (const track of doc.audio) {
    if (track.startFrame < 0 || track.startFrame >= frames) continue;
    const at = track.startFrame;
    sound[at] = sound[at] ? `${sound[at]}; ${track.name}` : track.name;
  }
  return { frames, fps: doc.meta.fps, columns, action, sound };
}
