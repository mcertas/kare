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
import { matchByShape, MomentSum, STRONG_COVERAGE, type RegionShape } from "./region-shape";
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
/** Biçimle eşlenecek alanın en küçük boyu, çizimin köşegenine oranla (küçük boşluklar değil). */
const MIN_SHAPE_SIZE = 0.03;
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

/** Şekillerin çizgileri boyunca `step` aralıklı noktalar (hizalama için). */
function linePoints(shapes: readonly Shape[], step: number, m: Mat2D): Vec2[] {
  const out: Vec2[] = [];
  for (const shape of shapes) {
    if (isPaintShape(shape)) continue;
    for (const contour of shape.contours) {
      if (contour.points.length < 2) continue;
      for (const q of densePolyline(contour, step)) out.push(transformPoint(m, q));
    }
  }
  return out;
}

/**
 * Çizimin bir çizimden ötekine ne kadar kaydığı (v2.24): iki çizimin çizgileri kaba bir
 * ızgarada üst üste en çok örtüşecek biçimde kaydırılır (önce kaba, sonra ince arama). Büyük
 * hareketlerde (karakter yürüyor) renkler doğru alanlara gitsin diye örnekler bu kadar kaydırılır.
 * Kayma örtüşmeyi belirgin artırmıyorsa (çizim yerinde) sıfır.
 */
export function drawingOffset(
  source: readonly Shape[],
  target: readonly Shape[],
  toTarget: Mat2D = [1, 0, 0, 1, 0, 0],
): Vec2 {
  // Arama alanı iki çizimin birleşik kutusu: kayma çizimin boyundan büyük olabilir.
  const b = boundsOf(target);
  const moved = linePoints(source, Infinity, toTarget);
  const xs = [b.minX, b.maxX, ...moved.map((q) => q.x)];
  const ys = [b.minY, b.maxY, ...moved.map((q) => q.y)];
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (!(size > 0) || !Number.isFinite(size)) return { x: 0, y: 0 };
  /** `cell` hücreli ızgarada `from` noktalarının `(dx, dy)` kaymayla `to`'ya değme sayısı. */
  const search = (cell: number, radius: number, start: Vec2): { offset: Vec2; score: number } => {
    const a = linePoints(source, cell / 2, toTarget);
    const t = linePoints(target, cell / 2, [1, 0, 0, 1, 0, 0]);
    const key = (x: number, y: number) => x * 73856093 + y;
    const hits = new Set<number>();
    // Hedefin çizgileri bir hücre kalınlaştırılır: küçük farklar da örtüşsün.
    for (const q of t) {
      const x = Math.floor(q.x / cell);
      const y = Math.floor(q.y / cell);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) hits.add(key(x + dx, y + dy));
    }
    const cells = new Map<number, Vec2>();
    for (const q of a) {
      const x = Math.floor((q.x + start.x) / cell);
      const y = Math.floor((q.y + start.y) / cell);
      cells.set(key(x, y), { x, y });
    }
    const list = [...cells.values()];
    const scoreAt = (dx: number, dy: number) => {
      let n = 0;
      for (const c of list) if (hits.has(key(c.x + dx, c.y + dy))) n++;
      return n;
    };
    let best = { dx: 0, dy: 0, score: scoreAt(0, 0) };
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const score = scoreAt(dx, dy);
        // Eşitlikte küçük kayma yeğlenir.
        if (
          score > best.score ||
          (score === best.score && dx * dx + dy * dy < best.dx ** 2 + best.dy ** 2)
        ) {
          best = { dx, dy, score };
        }
      }
    }
    return {
      offset: { x: start.x + best.dx * cell, y: start.y + best.dy * cell },
      score: best.score,
    };
  };
  const coarse = size / 48;
  const first = search(coarse, 24, { x: 0, y: 0 });
  const fine = size / 192;
  const refined = search(fine, 6, first.offset);
  // Kaymasız örtüşme aynı ölçekte; kayma onu belirgin aşmıyorsa çizim yerinde sayılır.
  const still = search(fine, 0, { x: 0, y: 0 }).score;
  return refined.score > still * 1.15 ? refined.offset : { x: 0, y: 0 };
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
  // Büyük hareket (v2.24): örnekler çizimin kaydığı kadar kaydırılır.
  const shift = drawingOffset(source.shapes, target.shapes, toTarget);
  const votes = new Map<number, Map<number, number>>();
  const totals: number[] = [];
  const sampleArea: number[] = [];
  // Dönen ya da büyüyen parçalar için (v2.25): her dolgunun biçimi, hedefin koordinatında.
  // Aynı stildeki dolgular tek renk sayılır (anahtarları ilk dolgunun sırası).
  const styleKeys = new Map<string, number>();
  const sources: { shape: RegionShape; key: number }[] = [];
  paints.forEach((shape, index) => {
    const { points, area } = samplesOf(shape);
    totals[index] = points.length;
    sampleArea[index] = area;
    const style = JSON.stringify(shape.style);
    if (!styleKeys.has(style)) styleKeys.set(style, index);
    const moments = new MomentSum();
    for (const p of points) {
      const q = transformPoint(toTarget, p);
      moments.add(q.x, q.y);
      const region = map.regionAt({ x: q.x + shift.x, y: q.y + shift.y });
      if (region === null) continue;
      let byFill = votes.get(region);
      if (!byFill) votes.set(region, (byFill = new Map()));
      byFill.set(index, (byFill.get(index) ?? 0) + 1);
    }
    const form = moments.shape(area);
    if (form) sources.push({ shape: form, key: styleKeys.get(style) ?? index });
  });

  let shapes = [...target.shapes];
  let filled = 0;
  const minShapeArea = (diagonal * MIN_SHAPE_SIZE) ** 2;
  for (let region = 0; region < map.count; region++) {
    let best = -1;
    let bestVotes = 0;
    for (const [index, count] of votes.get(region) ?? []) {
      if (count > bestVotes) {
        best = index;
        bestVotes = count;
      }
    }
    const regionArea = map.cellsOf(region) * map.cell * map.cell;
    const coverage =
      best < 0 ? 0 : (bestVotes * (sampleArea[best] ?? 1)) / Math.max(regionArea, 1e-9);
    const share = best < 0 ? 0 : bestVotes / Math.max(1, totals[best] ?? 1);
    let chosen = coverage >= STRONG_COVERAGE ? best : -1;
    if (chosen < 0 && regionArea >= minShapeArea) {
      // Örtüşme zayıf: önceki çizimde biçimce en benzer dolgu (dönmüş, büyümüş parça).
      const form = map.shapeOf(region);
      chosen = (form && matchByShape(form, sources, diagonal, shift)) ?? -1;
    }
    if (chosen < 0 && best >= 0 && (coverage >= MIN_COVERAGE || share >= MIN_SHARE)) {
      chosen = best;
    }
    const paint = paints[chosen];
    if (!paint) continue;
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

/**
 * Otomatik renklendirme yapılabilir mi: etkin katman bir switch'in vektör çizimi, switch ya da
 * (v2.25) birden çok çizimli raster katmanı.
 */
export function canAutoColor(doc: KareDocument, layerId: Id): boolean {
  const layer = findLayer(doc, layerId);
  if (layer?.type === "raster") return layer.drawings.length > 1;
  return owningSwitch(doc, layerId) !== null;
}
