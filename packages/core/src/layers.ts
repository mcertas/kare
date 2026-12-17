import {
  IDENTITY,
  multiply,
  rectCorners,
  rotation,
  scaling,
  transformPoint,
  translation,
  type Mat2D,
  type Rect,
  type Vec2,
} from "@kare/geometry";
import {
  noteBoxSize,
  type ContainerLayer,
  type KareDocument,
  type Layer,
  type LayerTransform,
  type NoteContent,
  type SymbolDefinition,
  type TextContent,
} from "./document";
import type { Id } from "./ids";
import { warpPoints } from "./warp";

// Katman ağacı yardımcıları. Katmanlar iç içe gruplar halinde bir ağaçtır; her dizi alttan
// üste çizim sırasıdır. Tüm fonksiyonlar saftır ve değişmeyen dalları aynı nesne olarak bırakır.

/** Grup, kemik, switch ve warp katmanları alt katman taşır. */
export function isContainer(layer: Layer): layer is ContainerLayer {
  return (
    layer.type === "group" ||
    layer.type === "bone" ||
    layer.type === "switch" ||
    layer.type === "warp"
  );
}

export interface LayerLocation {
  readonly layer: Layer;
  /** Kök düzeyindeyse `null`. */
  readonly parent: ContainerLayer | null;
  readonly index: number;
  /** Kökten ebeveyne kadar gruplar (ve kemik katmanları). */
  readonly ancestors: readonly ContainerLayer[];
}

export function locateLayer(
  layers: readonly Layer[],
  id: Id,
  ancestors: readonly ContainerLayer[] = [],
): LayerLocation | null {
  for (const [index, layer] of layers.entries()) {
    if (layer.id === id) return { layer, parent: ancestors.at(-1) ?? null, index, ancestors };
    if (isContainer(layer)) {
      const found = locateLayer(layer.children, id, [...ancestors, layer]);
      if (found) return found;
    }
  }
  return null;
}

export function findLayer(doc: KareDocument, id: Id): Layer | undefined {
  return locateLayer(doc.layers, id)?.layer;
}

/** Katman zamanı dönüşümü: ana zaman çizelgesi karesi ↔ katmanın kendi karesi. */
export interface LayerTimeMap {
  /** Ana karede katmanın gördüğü kare (kesirli olabilir). */
  toLocal(frame: number): number;
  /** Katmanın karesinin ana zaman çizelgesindeki yeri (kesirli olabilir). */
  toGlobal(frame: number): number;
  /** Katman ya da üstlerinden biri zamanı değiştiriyor mu? */
  readonly shifted: boolean;
}

const IDENTITY_TIME: LayerTimeMap = { toLocal: (f) => f, toGlobal: (f) => f, shifted: false };

/**
 * Katmanın (üstleriyle birlikte) zaman kaydırması ve hızı. Anahtarlar katmanın kendi karesine
 * yazılır; zaman çizelgesi onları `toGlobal` ile ana zamandaki yerlerinde gösterir.
 */
export function layerTimeMap(doc: KareDocument, id: Id | null): LayerTimeMap {
  const location = id === null ? null : locateLayer(doc.layers, id);
  if (!location) return IDENTITY_TIME;
  const timings = [...location.ancestors, location.layer]
    .map((l) => l.timing)
    .filter((t) => t !== undefined);
  if (timings.length === 0) return IDENTITY_TIME;
  return {
    toLocal: (frame) => timings.reduce((f, t) => (f - t.offset) * t.speed, frame),
    toGlobal: (frame) => timings.reduceRight((f, t) => f / t.speed + t.offset, frame),
    shifted: true,
  };
}

/** Katmanın kendi karesi, anahtar yazmak için tam sayıya yuvarlanmış (0'dan küçük olmaz). */
export function layerKeyFrame(doc: KareDocument, id: Id | null, frame: number): number {
  const time = layerTimeMap(doc, id);
  return time.shifted ? Math.max(0, Math.round(time.toLocal(frame))) : frame;
}

/** `id` kimlikli katmanı `edit` ile değiştirir; bulunamazsa aynı diziyi döndürür. */
export function mapLayer(
  layers: readonly Layer[],
  id: Id,
  edit: (layer: Layer) => Layer,
): readonly Layer[] {
  let changed = false;
  const next = layers.map((layer) => {
    if (layer.id === id) {
      changed = true;
      return edit(layer);
    }
    if (isContainer(layer)) {
      const children = mapLayer(layer.children, id, edit);
      if (children !== layer.children) {
        changed = true;
        return { ...layer, children };
      }
    }
    return layer;
  });
  return changed ? next : layers;
}

export function removeLayer(layers: readonly Layer[], id: Id): readonly Layer[] {
  if (layers.some((l) => l.id === id)) return layers.filter((l) => l.id !== id);
  let changed = false;
  const next = layers.map((layer) => {
    if (!isContainer(layer)) return layer;
    const children = removeLayer(layer.children, id);
    if (children === layer.children) return layer;
    changed = true;
    return { ...layer, children };
  });
  return changed ? next : layers;
}

/** `parentId` grubunun (veya kökün) `index` konumuna ekler. */
export function insertLayer(
  layers: readonly Layer[],
  parentId: Id | null,
  index: number,
  layer: Layer,
): readonly Layer[] {
  const insertInto = (list: readonly Layer[]) => [
    ...list.slice(0, index),
    layer,
    ...list.slice(index),
  ];
  if (parentId === null) return insertInto(layers);
  return mapLayer(layers, parentId, (parent) =>
    isContainer(parent) ? { ...parent, children: insertInto(parent.children) } : parent,
  );
}

/** Ağacı çizim sırasıyla (önce ebeveyn, sonra alttan üste çocuklar) gezer. */
export function flattenLayers(
  layers: readonly Layer[],
  depth = 0,
): { layer: Layer; depth: number }[] {
  return layers.flatMap((layer) => [
    { layer, depth },
    ...(isContainer(layer) ? flattenLayers(layer.children, depth + 1) : []),
  ]);
}

/**
 * Yeni katmanın adı (v2.16): türün kendi sayacıyla, "Layer 1", "Layer 2", "Text 1"… Aynı ön
 * ekli adların en büyük numarasının bir fazlası; böylece silinen katmanın adı yeniden verilmez.
 */
export function nextLayerName(layers: readonly Layer[], prefix: string): string {
  let max = 0;
  for (const { layer } of flattenLayers(layers)) {
    if (!layer.name.startsWith(`${prefix} `)) continue;
    const rest = layer.name.slice(prefix.length + 1);
    if (/^\d+$/.test(rest)) max = Math.max(max, Number(rest));
  }
  return `${prefix} ${max + 1}`;
}

/** Ortalama harf genişliği, font boyunun katı (çekirdek yazı ölçemez; yaklaşık). */
const CHAR_WIDTH = 0.55;

/**
 * Metnin katman koordinatındaki yaklaşık kutusu: en uzun satır × ortalama harf genişliği,
 * satır sayısı × satır aralığı. Pivot, Transform Layer kutusu ve tıklama için yeterli.
 */
export function textBounds(text: TextContent): Rect {
  const lines = text.content.split("\n");
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const width = longest * text.size * CHAR_WIDTH * (text.bold ? 1.08 : 1);
  const height = Math.max(1, lines.length) * text.size * text.lineHeight;
  const x =
    text.align === "left" ? text.x : text.align === "center" ? text.x - width / 2 : text.x - width;
  return { x, y: text.y, width, height };
}

/** Notun katman koordinatındaki kutusu. */
export function noteBounds(note: NoteContent): Rect {
  return { x: note.x, y: note.y, ...noteBoxSize(note) };
}

/** Metin ya da not katmanının kutusu (tıklama ve taşıma için); ikisi de değilse `null`. */
export function boxBounds(layer: {
  readonly text?: TextContent | null;
  readonly note?: NoteContent | null;
}): Rect | null {
  if (layer.text) return textBounds(layer.text);
  if (layer.note) return noteBounds(layer.note);
  return null;
}

/**
 * Katmanın kendi noktalarının kimlikleri (alt katmanlarınki hariç): vektör katmanında şekil
 * noktaları, warp katmanında ızgara noktaları. Nokta kanalları bu kimliklerle tutulur.
 */
export function layerPointIds(layer: Layer): Id[] {
  switch (layer.type) {
    case "vector":
      return layer.shapes.flatMap((s) => s.contours.flatMap((c) => c.points.map((p) => p.id)));
    case "warp":
      return warpPoints(layer.mesh).map((p) => p.id);
    default:
      return [];
  }
}

/** `id`, `layer`'ın kendisi veya alt katmanlarından biri mi? */
export function containsLayer(layer: Layer, id: Id): boolean {
  if (layer.id === id) return true;
  return isContainer(layer) && layer.children.some((child) => containsLayer(child, id));
}

/** Katman koordinatından üst katman koordinatına dönüşüm matrisi. */
export function layerMatrix(t: LayerTransform): Mat2D {
  return multiply(
    translation(t.x + t.pivotX, t.y + t.pivotY),
    multiply(
      rotation((t.rotation * Math.PI) / 180),
      multiply(scaling(t.scaleX, t.scaleY), translation(-t.pivotX, -t.pivotY)),
    ),
  );
}

/** Üst katmanların dönüşümlerinin çarpımı (katmanın kendisi hariç). */
export function parentWorldMatrix(doc: KareDocument, id: Id): Mat2D {
  const location = locateLayer(doc.layers, id);
  if (!location) return IDENTITY;
  return location.ancestors.reduce(
    (m, group) => multiply(m, layerMatrix(group.transform)),
    IDENTITY,
  );
}

/** Katman koordinatından dünya (sahne) koordinatına dönüşüm. */
export function layerWorldMatrix(doc: KareDocument, id: Id): Mat2D {
  const layer = findLayer(doc, id);
  const parent = parentWorldMatrix(doc, id);
  return layer ? multiply(parent, layerMatrix(layer.transform)) : parent;
}

/** Katman ve tüm üst grupları görünür ve kilitsizse düzenlenebilir. */
export function isLayerEditable(doc: KareDocument, id: Id): boolean {
  const location = locateLayer(doc.layers, id);
  if (!location) return false;
  return [...location.ancestors, location.layer].every((l) => l.visible && !l.locked);
}

function boundsOf(points: readonly Vec2[]): Rect | null {
  if (points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Katmanın kendi koordinatında sınır kutusu. Eğriler kontrol noktalarıyla yaklaşık hesaplanır
 * (eğri her zaman bu kutunun içindedir). Boş katman için `null`.
 */
export function layerLocalBounds(
  layer: Layer,
  symbols: readonly SymbolDefinition[] = [],
  /** İçinden geçilen semboller (iç içe sembollerde döngüye girmemek için). */
  symbolStack: readonly Id[] = [],
): Rect | null {
  const childrenBounds = (children: readonly Layer[], stack = symbolStack) =>
    boundsOf(
      children.flatMap((child) => {
        const bounds = layerLocalBounds(child, symbols, stack);
        if (!bounds) return [];
        const m = layerMatrix(child.transform);
        return rectCorners(bounds).map((p) => transformPoint(m, p));
      }),
    );
  switch (layer.type) {
    case "image":
    case "raster":
      return { x: 0, y: 0, width: layer.width, height: layer.height };
    // Parçacık katmanının sınırı yayıcı alanıdır (v2.24); çizgi ya da noktada da tutulabilsin.
    case "particles": {
      const { x, y, width, height } = layer.particles.emitter;
      const pad = 8;
      return {
        x: width > 0 ? x : x - pad,
        y: height > 0 ? y : y - pad,
        width: width > 0 ? width : pad * 2,
        height: height > 0 ? height : pad * 2,
      };
    }
    case "vector":
      return boundsOf([
        ...(layer.text ? rectCorners(textBounds(layer.text)) : []),
        ...(layer.note ? rectCorners(noteBounds(layer.note)) : []),
        ...layer.shapes.flatMap((s) =>
          s.contours.flatMap((c) =>
            c.points.flatMap((p) => [
              p,
              { x: p.x + p.handleIn.x, y: p.y + p.handleIn.y },
              { x: p.x + p.handleOut.x, y: p.y + p.handleOut.y },
            ]),
          ),
        ),
      ]);
    case "group":
    case "bone":
    case "switch":
    case "warp":
      return childrenBounds(layer.children);
    // Sembol örneği: sembolün katmanları (sembol listesi verilmezse bilinmez).
    case "symbol": {
      if (symbolStack.includes(layer.symbolId)) return null;
      const def = symbols.find((d) => d.id === layer.symbolId);
      return def ? childrenBounds(def.layers, [...symbolStack, def.id]) : null;
    }
  }
}
