import type { KareDocument, Layer } from "./document";
import type { Id } from "./ids";
import { flattenLayers, locateLayer } from "./layers";
import { activeRasterDrawing, evaluate, switchChildAt, type ResolvedScene } from "./scene";
import { lastFrame } from "./frames";

/** Onion skin'de gösterilen bir komşu kare. */
export interface OnionFrame {
  readonly frame: number;
  /**
   * Geçerli kareye uzaklık: önceki kareler negatif, sonrakiler pozitif. Çizim modunda kaç çizim
   * önce ya da sonra olduğu (1, 2…).
   */
  readonly offset: number;
  /** Yalnızca ilgili katmanları içeren sahne. */
  readonly scene: ResolvedScene;
}

/**
 * Komşular nasıl sayılır (v2.23): `frames` geçerli karenin önündeki ve arkasındaki kareler;
 * `drawings` kare kare çizimde önceki ve sonraki çizimler (her biri kaç kare görünürse görünsün,
 * Toon Boom'daki gibi). Çizim sayılamayan katmanlarda `drawings` kareler gibi çalışır.
 */
export type OnionMode = "frames" | "drawings";

export interface OnionOptions {
  readonly mode?: OnionMode;
  /** `active`: etkin katman (bkz. `onionLayerIds`); `all`: bütün görünen katmanlar (v2.23). */
  readonly layers?: "active" | "all";
}

/**
 * Onion skin'in kök katmanı: etkin katman; etkin katman bir switch katmanının içindeyse switch
 * (kare kare çizimde komşu karelerin çizimi görünsün). Hayaletler bu katmanın altına çizilir.
 */
export function onionRootId(doc: KareDocument, layerId: Id): Id | null {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return null;
  return location.parent?.type === "switch" ? location.parent.id : location.layer.id;
}

/** Onion skin'de gösterilecek katmanlar: kök katman (bkz. `onionRootId`) ve altındakiler. */
export function onionLayerIds(doc: KareDocument, layerId: Id): Set<Id> {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return new Set();
  const root = location.parent?.type === "switch" ? location.parent : location.layer;
  return new Set(flattenLayers([root]).map((entry) => entry.layer.id));
}

/**
 * Çizim modunda karenin "çizimi": etkin katman bir switch'in içindeyse (ya da switch ise) o
 * karede görünen alt katman, raster katmanıysa görünen çizim. Çizim kavramı yoksa `null`.
 */
function drawingAt(doc: KareDocument, layerId: Id): ((frame: number) => Id | null) | null {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return null;
  const owner: Layer = location.parent?.type === "switch" ? location.parent : location.layer;
  if (owner.type === "switch") return (frame) => switchChildAt(doc, owner, frame);
  if (owner.type === "raster") {
    return (frame) => activeRasterDrawing(owner, doc.animation, frame);
  }
  return null;
}

/**
 * Çizim modunda komşular: geçerli kareden geriye ve ileriye bakarak her yönde ilk `count` farklı
 * çizim; her birinin geçerli kareye en yakın göründüğü kare. Uzaktan yakına sıralı.
 */
function drawingNeighbors(
  last: number,
  frame: number,
  count: number,
  drawing: (frame: number) => Id | null,
): { frame: number; offset: number }[] {
  const found: { frame: number; offset: number }[] = [];
  for (const step of [-1, 1] as const) {
    let previous = drawing(frame);
    let index = 0;
    for (let f = frame + step; f >= 0 && f <= last && index < count; f += step) {
      const id = drawing(f);
      if (id === previous) continue;
      previous = id;
      index++;
      found.push({ frame: f, offset: step * index });
    }
  }
  return found.sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset));
}

/**
 * Geçerli karenin önündeki ve arkasındaki `count` karenin (ya da çizimin, bkz. `OnionMode`)
 * sahneleri, yalnızca gösterilecek katmanlarla; doküman sınırları dışındakiler atlanır. Uzaktan
 * yakına sıralı (yakın kareler üstte çizilsin).
 */
export function onionSkin(
  doc: KareDocument,
  frame: number,
  layerId: Id,
  count: number,
  { mode = "frames", layers = "active" }: OnionOptions = {},
): OnionFrame[] {
  const ids = onionLayerIds(doc, layerId);
  if (ids.size === 0 || count <= 0) return [];
  const last = lastFrame(doc.meta);
  const drawing = mode === "drawings" ? drawingAt(doc, layerId) : null;
  const targets = drawing
    ? drawingNeighbors(last, frame, count, drawing)
    : Array.from({ length: count }, (_, i) => count - i).flatMap((distance) =>
        [-distance, distance]
          .filter((offset) => frame + offset >= 0 && frame + offset <= last)
          .map((offset) => ({ frame: frame + offset, offset })),
      );
  return targets.map(({ frame: target, offset }) => {
    const scene = evaluate(doc, target);
    return {
      frame: target,
      offset,
      scene:
        layers === "all" ? scene : { ...scene, layers: scene.layers.filter((l) => ids.has(l.id)) },
    };
  });
}

/**
 * Önceki (`-1`) ya da sonraki (`1`) çizimin başladığı kare (ışık masası, v2.23): kare kare
 * çizimde (switch ya da raster katmanı) geçerli çizimden önceki/sonraki çizime geçiş. Önceki
 * çizim için o çizimin ilk karesi; çizim kavramı yoksa ya da o yönde çizim yoksa `null`.
 */
export function neighborDrawingFrame(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  direction: -1 | 1,
): number | null {
  const drawing = drawingAt(doc, layerId);
  if (!drawing) return null;
  const last = lastFrame(doc.meta);
  const current = drawing(frame);
  let f = frame + direction;
  while (f >= 0 && f <= last && drawing(f) === current) f += direction;
  if (f < 0 || f > last) return null;
  if (direction === 1) return f;
  const previous = drawing(f);
  while (f > 0 && drawing(f - 1) === previous) f--;
  return f;
}

/** Katmanda (ya da içinde olduğu switch'te) kare kare çizim var mı (ışık masası, v2.23)? */
export function hasDrawings(doc: KareDocument, layerId: Id): boolean {
  return drawingAt(doc, layerId) !== null;
}
