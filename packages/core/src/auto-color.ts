import {
  invert,
  multiply,
  pointInPolygons,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import { densePolyline } from "./boolean";
import type { Command } from "./command";
import { patchDocument } from "./commands/animation";
import type { KareDocument, Layer, Shape, VectorLayer } from "./document";
import { mapFillAreas } from "./fill-region";
import { createId, type Id } from "./ids";
import { findLayer, layerMatrix, locateLayer, mapLayer } from "./layers";
import { neighborDrawingFrame } from "./onion";
import { switchChildAt } from "./scene";

// Otomatik renklendirme (v2.24, TVPaint CTG ve CACANi gibi): bir çizimin boya kovası
// dolgularını sonraki çizimin karşılık gelen kapalı alanlarına taşır.
// 1. Kaynak dolgular: çizgisi olmayan, dolgulu şekiller (boya kovasının yaptıkları).
// 2. Her dolgunun içinden düzenli aralıklı örnek noktalar alınır ve hedef çizimin koordinatına
//    taşınır.
// 3. Hedef çizimin kapalı alanları bir kez çıkarılır (boya kovasıyla aynı boşluk kapatma); her
//    örnek düştüğü alana dolgusunun oyunu verir.
// 4. Her alan en çok oy alan dolgunun stiliyle, boya kovasının bulduğu sınırla doldurulur;
//    örtüşmesi zayıf eşleşmeler (yeni beliren alanlar) boş kalır. Hedefte zaten boyalı alanlar
//    duvar sayıldığı için dokunulmaz.

export interface AutoColorOptions {
  /** Kapatılacak boşluğun genişliği, hücre cinsinden (boya kovasındaki ekran pikseli gibi). */
  readonly gapCells: number;
  /** Izgara hücresi (katman birimi); verilmezse çizimin boyutundan. */
  readonly cellSize?: number;
}

/** Dolgu şekli mi (boya kovasının yaptığı gibi: dolgulu, çizgisiz)? */
export function isPaintShape(shape: Shape): boolean {
  return shape.style.fill !== null && shape.style.stroke === null;
}

/** Bir kaynak dolgunun bir alandaki payı en az bu kadarsa (alanın kapladığı oran) eşleşir. */
const MIN_COVERAGE = 0.25;
/** Ya da kaynak dolgunun örneklerinin en az bu kadarı o alana düşüyorsa. */
const MIN_SHARE = 0.5;
/** Kaynak dolgu başına en çok örnek sayısı (yaklaşık). */
const SAMPLES_PER_FILL = 400;

function drawingOf(doc: KareDocument, id: Id): VectorLayer | null {
  const layer = findLayer(doc, id);
  return layer?.type === "vector" ? layer : null;
}

/** Şekillerin kutusu (kayıtlı noktalar ve kolları). */
function boundsOf(shapes: readonly Shape[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (const p of contour.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Dolgunun içinden düzenli aralıklı örnekler ve aralığın alanı (bir örneğin temsil ettiği). */
function samplesOf(shape: Shape): { points: Vec2[]; area: number } {
  const b = boundsOf([shape]);
  const width = b.maxX - b.minX;
  const height = b.maxY - b.minY;
  if (!(width > 0 && height > 0)) return { points: [], area: 1 };
  const step = Math.max(Math.sqrt((width * height) / SAMPLES_PER_FILL), 1e-3);
  const polygons = shape.contours
    .filter((c) => c.closed && c.points.length >= 3)
    .map((c) => densePolyline(c, step / 2));
  const points: Vec2[] = [];
  for (let y = b.minY + step / 2; y < b.maxY; y += step) {
    for (let x = b.minX + step / 2; x < b.maxX; x += step) {
      const p = { x, y };
      if (pointInPolygons(polygons, p, shape.style.fillRule)) points.push(p);
    }
  }
  return { points, area: step * step };
}

/** Bir çizimin koordinatından ötekinin koordinatına (ikisi de aynı üst katmanın içinde). */
function between(from: Layer, to: Layer): Mat2D {
  const inverse = invert(layerMatrix(to.transform)) ?? [1, 0, 0, 1, 0, 0];
  return multiply(inverse, layerMatrix(from.transform));
}

/**
 * `source` çiziminin dolgularını `target` çiziminin boş kapalı alanlarına taşıyan şekiller,
 * hedefin şekillerine eklenmiş olarak. Eşleşen alan yoksa `null`.
 */
function colorShapes(
  source: VectorLayer,
  target: VectorLayer,
  options: AutoColorOptions,
): { shapes: Shape[]; filled: number } | null {
  const paints = source.shapes.filter(isPaintShape);
  if (paints.length === 0 || target.shapes.length === 0) return null;
  const b = boundsOf(target.shapes);
  const diagonal = Math.hypot(b.maxX - b.minX, b.maxY - b.minY);
  const cellSize = options.cellSize ?? Math.max(diagonal / 1200, 0.05);
  const fillOptions = { cellSize, gap: Math.max(0, options.gapCells) * cellSize };
  const map = mapFillAreas(target.shapes, fillOptions);
  if (!map || map.count === 0) return null;

  // Oylar: alan → (kaynak dolgu → örnek sayısı).
  const toTarget = between(source, target);
  const votes = new Map<number, Map<number, number>>();
  const totals: number[] = [];
  const sampleArea: number[] = [];
  paints.forEach((shape, index) => {
    const { points, area } = samplesOf(shape);
    totals[index] = points.length;
    sampleArea[index] = area;
    for (const p of points) {
      const region = map.regionAt(transformPoint(toTarget, p));
      if (region === null) continue;
      let byFill = votes.get(region);
      if (!byFill) votes.set(region, (byFill = new Map()));
      byFill.set(index, (byFill.get(index) ?? 0) + 1);
    }
  });

  let shapes = [...target.shapes];
  let filled = 0;
  for (const [region, byFill] of [...votes].sort((a, c) => a[0] - c[0])) {
    let best = -1;
    let bestVotes = 0;
    for (const [index, count] of byFill) {
      if (count > bestVotes) {
        best = index;
        bestVotes = count;
      }
    }
    const paint = paints[best];
    if (!paint) continue;
    const regionArea = map.cellsOf(region) * map.cell * map.cell;
    const coverage = (bestVotes * (sampleArea[best] ?? 1)) / Math.max(regionArea, 1e-9);
    const share = bestVotes / Math.max(1, totals[best] ?? 1);
    if (coverage < MIN_COVERAGE && share < MIN_SHARE) continue;
    const area = map.areaOf(region);
    if (!area) continue;
    const shape: Shape = {
      id: createId("shp"),
      contours: area.contours,
      style: { ...paint.style, fillRule: "evenodd" },
    };
    const below = shapes.findIndex((s) => s.id === area.belowShapeId);
    const at = below === -1 ? 0 : below;
    shapes = [...shapes.slice(0, at), shape, ...shapes.slice(at)];
    filled++;
  }
  return filled > 0 ? { shapes, filled } : null;
}

/** Sonuç: komut (değişiklik yoksa \`null\`) ve boyanan alan sayısı. */
export interface AutoColorResult {
  readonly command: Command | null;
  readonly filled: number;
  /** Boyanan çizim sayısı (ileri doğru renklendirmede). */
  readonly drawings: number;
}

/** Katman bir switch'in çizimi mi; öyleyse switch katmanı. */
function owningSwitch(doc: KareDocument, layerId: Id) {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return null;
  if (location.layer.type === "switch") return location.layer;
  return location.parent?.type === "switch" ? location.parent : null;
}

/** `frame` karesinde görünen çizim (switch'in alt katmanı), vektörse. */
function drawingAt(doc: KareDocument, layerId: Id, frame: number): VectorLayer | null {
  const owner = owningSwitch(doc, layerId);
  if (!owner) return null;
  const id = switchChildAt(doc, owner, frame);
  return id === null ? null : drawingOf(doc, id);
}

/**
 * Kare kare çizimde (switch katmanı) `frame` karesinde görünen çizimi bir önceki çizimin
 * dolgularıyla boyar. Önceki çizim yoksa ya da eşleşen alan yoksa komut \`null\`.
 */
export function autoColorFromPrevious(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  options: AutoColorOptions,
): AutoColorResult {
  const target = drawingAt(doc, layerId, frame);
  const previousFrame = neighborDrawingFrame(doc, layerId, frame, -1);
  const source = previousFrame === null ? null : drawingAt(doc, layerId, previousFrame);
  if (!target || !source || source.id === target.id) {
    return { command: null, filled: 0, drawings: 0 };
  }
  const result = colorShapes(source, target, options);
  if (!result) return { command: null, filled: 0, drawings: 0 };
  return {
    command: patchDocument(doc, "Auto-color", {
      layers: mapLayer(doc.layers, target.id, (l) =>
        l.type === "vector" ? { ...l, shapes: result.shapes } : l,
      ),
    }),
    filled: result.filled,
    drawings: 1,
  };
}

/**
 * `frame` karesindeki çizimden başlayarak sonraki bütün çizimleri zincirleme boyar: her çizim
 * bir öncekinin (az önce boyanmış haliyle) dolgularını alır. Tek geri alma adımı.
 */
export function autoColorFollowing(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  options: AutoColorOptions,
): AutoColorResult {
  let current = doc;
  let at = frame;
  let filled = 0;
  let drawings = 0;
  const seen = new Set<Id>();
  for (;;) {
    const source = drawingAt(current, layerId, at);
    if (!source || seen.has(source.id)) break;
    seen.add(source.id);
    const next = neighborDrawingFrame(current, layerId, at, 1);
    if (next === null) break;
    const target = drawingAt(current, layerId, next);
    if (target && !seen.has(target.id)) {
      const result = colorShapes(source, target, options);
      if (result) {
        current = {
          ...current,
          layers: mapLayer(current.layers, target.id, (l) =>
            l.type === "vector" ? { ...l, shapes: result.shapes } : l,
          ),
        };
        filled += result.filled;
        drawings++;
      }
    }
    at = next;
  }
  if (current === doc) return { command: null, filled: 0, drawings: 0 };
  return {
    command: patchDocument(doc, "Auto-color", { layers: current.layers }),
    filled,
    drawings,
  };
}

/** Otomatik renklendirme yapılabilir mi: etkin katman bir switch'in vektör çizimi ya da switch. */
export function canAutoColor(doc: KareDocument, layerId: Id): boolean {
  return owningSwitch(doc, layerId) !== null;
}
