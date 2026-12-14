import { autoKey, withChannel } from "../animation";
import type { Command } from "../command";
import {
  createRasterLayer,
  type KareDocument,
  type LayerTransform,
  type RasterDrawing,
  type RasterLayer,
} from "../document";
import { createId, type Id } from "../ids";
import { findLayer, insertLayer, mapLayer } from "../layers";
import { activeRasterDrawing } from "../scene";
import { patchDocument } from "./animation";

// Raster katmanı komutları (v2.0). Pikseller uygulamada (tuvalle) hesaplanır; çekirdek yalnızca
// çizimin yeni resmini (PNG data URL) kaydeder. Görünen çizim switch kanalıyla seçilir.

/** Çizim anahtarları karışmaz; her çizim bir sonrakine kadar görünür. */
const DRAWING_INTERPOLATION = "step";

function rasterLayer(doc: KareDocument, id: Id): RasterLayer {
  const layer = findLayer(doc, id);
  if (layer?.type !== "raster") throw new Error(`Raster layer not found: ${id}`);
  return layer;
}

/** Bu karede görünen çizimin kimliği (`frame` katmanın kendi karesi). */
export function rasterDrawingAt(doc: KareDocument, layerId: Id, frame: number): Id | null {
  return activeRasterDrawing(rasterLayer(doc, layerId), doc.animation, frame);
}

/** Kanalsız durumda (kayıtlı değerlerle) görünen çizim. */
function baseDrawing(layer: RasterLayer, doc: KareDocument): Id | null {
  return activeRasterDrawing(layer, { ...doc.animation, switches: {} }, 0);
}

/** `frame` karesinden itibaren `drawingId` görünsün (otomatik anahtar kuralıyla). */
function withExposure(
  doc: KareDocument,
  layer: RasterLayer,
  drawingId: Id,
  frame: number,
  drawings: readonly RasterDrawing[],
): Pick<KareDocument, "layers" | "animation"> {
  const base = baseDrawing(layer, doc) ?? drawingId;
  const keyed = autoKey(
    doc.animation.switches[layer.id],
    base,
    frame,
    drawingId,
    DRAWING_INTERPOLATION,
  );
  const layers = mapLayer(doc.layers, layer.id, (l) =>
    l.type === "raster" ? { ...l, drawings, ...(keyed ? {} : { current: drawingId }) } : l,
  );
  return {
    layers,
    animation: keyed
      ? withChannel(doc.animation, { kind: "switch", layerId: layer.id }, keyed)
      : doc.animation,
  };
}

/**
 * Çizimin resmini değiştirir (fırça ya da silgi izi). `drawingId` `null` ise (katmanda hiç çizim
 * yok) `frame` karesinde yeni bir çizim başlar.
 */
export function paintRaster(
  doc: KareDocument,
  layerId: Id,
  drawingId: Id | null,
  src: string,
  { frame = 0, label = "Paint" }: { frame?: number; label?: string } = {},
): Command {
  const layer = rasterLayer(doc, layerId);
  if (drawingId === null) {
    const drawing: RasterDrawing = { id: createId("drw"), src };
    return patchDocument(
      doc,
      label,
      withExposure(doc, layer, drawing.id, frame, [...layer.drawings, drawing]),
    );
  }
  if (!layer.drawings.some((d) => d.id === drawingId)) {
    throw new Error(`Drawing not found: ${drawingId}`);
  }
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "raster"
        ? { ...l, drawings: l.drawings.map((d) => (d.id === drawingId ? { ...d, src } : d)) }
        : l,
    ),
  });
}

/**
 * Kare kare çizim: `frame` karesinden itibaren yeni bir çizim gösterir. `copyCurrent` ise o
 * karede görünen çizimin kopyasıyla başlar. Yeni çizimin kimliğini de döndürür.
 */
export function addRasterDrawing(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  { copyCurrent = false }: { copyCurrent?: boolean } = {},
): { command: Command; drawingId: Id } {
  const layer = rasterLayer(doc, layerId);
  const visible = activeRasterDrawing(layer, doc.animation, frame);
  const src = copyCurrent ? (layer.drawings.find((d) => d.id === visible)?.src ?? "") : "";
  const drawing: RasterDrawing = { id: createId("drw"), src };
  return {
    command: patchDocument(
      doc,
      copyCurrent ? "Duplicate drawing" : "New drawing",
      withExposure(doc, layer, drawing.id, frame, [...layer.drawings, drawing]),
    ),
    drawingId: drawing.id,
  };
}

/**
 * Çizimi siler; onu gösteren anahtarlar da kalkar (önceki çizim uzar). Son çizim de silinebilir:
 * katman boş kalır, ilk fırça izi yeni çizim açar.
 */
export function deleteRasterDrawing(doc: KareDocument, layerId: Id, drawingId: Id): Command {
  const layer = rasterLayer(doc, layerId);
  const drawings = layer.drawings.filter((d) => d.id !== drawingId);
  if (drawings.length === layer.drawings.length) {
    throw new Error(`Drawing not found: ${drawingId}`);
  }
  const channel = doc.animation.switches[layerId];
  const keys = channel?.keys.filter((k) => k.value !== drawingId);
  const current = layer.current === drawingId ? (drawings[0]?.id ?? null) : layer.current;
  return patchDocument(doc, "Delete drawing", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "raster" ? { ...l, drawings, current } : l,
    ),
    ...(channel
      ? {
          animation: withChannel(
            doc.animation,
            { kind: "switch", layerId },
            keys && keys.length > 0 ? { keys } : undefined,
          ),
        }
      : {}),
  });
}

export interface RasterSequenceOptions {
  readonly name: string;
  /** Katmanın piksel boyutu; bütün resimler bu boyutta olmalı (uygulama ölçekler). */
  readonly width: number;
  readonly height: number;
  /** Sıradaki resimler (PNG data URL). */
  readonly sources: readonly string[];
  /** İlk resmin karesi. */
  readonly startFrame: number;
  /** Her resim kaç kare görünür (1: her karede bir, 2: ikişerli…). */
  readonly hold: number;
  readonly parentId: Id | null;
  readonly index: number;
  readonly transform: LayerTransform;
  /** Kılavuz (yalnızca editörde, dışa aktarılmaz): kaba çizim üzerinden temize çekmek için. */
  readonly guide: boolean;
}

/**
 * Resim dizisini (v2.23, kaba çizimden temize çekme) tek bir raster katmanı olarak ekler: her
 * resim bir çizim, `startFrame`'den başlayarak `hold` karede bir. Zamanlama switch kanalındaki
 * anahtarlardır; zaman çizelgesinde sürüklenerek değiştirilebilir. `startFrame`'den önce boş bir
 * çizim görünür. Dizi belgeden uzunsa belge uzar. Tek geri alma adımı.
 */
export function importRasterSequence(
  doc: KareDocument,
  options: RasterSequenceOptions,
): { command: Command; layerId: Id; endFrame: number } {
  const { sources, startFrame, hold } = options;
  if (sources.length === 0) throw new Error("No images in the sequence");
  const step = Math.max(1, Math.round(hold));
  const start = Math.max(0, Math.round(startFrame));
  const drawings: RasterDrawing[] = sources.map((src) => ({ id: createId("drw"), src }));
  const blank: RasterDrawing | null = start > 0 ? { id: createId("drw"), src: "" } : null;
  const all = blank ? [blank, ...drawings] : drawings;
  const layer: RasterLayer = {
    ...createRasterLayer(options.name, { width: options.width, height: options.height }),
    transform: options.transform,
    drawings: all,
    current: all[0]?.id ?? null,
    ...(options.guide ? { guide: true } : {}),
  };
  let next: KareDocument = {
    ...doc,
    layers: insertLayer(doc.layers, options.parentId, options.index, layer),
  };
  drawings.forEach((drawing, i) => {
    const current = findLayer(next, layer.id);
    if (current?.type !== "raster") return;
    next = { ...next, ...withExposure(next, current, drawing.id, start + i * step, all) };
  });
  const endFrame = start + drawings.length * step;
  // Son çizimin son karesi animasyonun son karesini aşıyorsa süre uzar (süre = son kare).
  const meta =
    endFrame - 1 > doc.meta.duration ? { ...doc.meta, duration: endFrame - 1 } : doc.meta;
  const before = { layers: doc.layers, animation: doc.animation, meta: doc.meta };
  const after = { layers: next.layers, animation: next.animation, meta };
  return {
    command: {
      label: "Import image sequence",
      apply: (d) => ({ ...d, ...after }),
      revert: (d) => ({ ...d, ...before }),
    },
    layerId: layer.id,
    endFrame,
  };
}

/**
 * Birden çok çizimin resmini birlikte değiştirir (otomatik renklendirme, v2.25): tek geri alma
 * adımı. Katmanda olmayan çizimler yok sayılır.
 */
export function setRasterDrawingSources(
  doc: KareDocument,
  layerId: Id,
  sources: ReadonlyMap<Id, string>,
  label = "Auto-color",
): Command {
  rasterLayer(doc, layerId);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "raster"
        ? {
            ...l,
            drawings: l.drawings.map((d) => {
              const src = sources.get(d.id);
              return src === undefined ? d : { ...d, src };
            }),
          }
        : l,
    ),
  });
}
