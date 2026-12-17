import { cubicAt, cubicLength, type Vec2 } from "@kare/geometry";
import type {
  BrushDual,
  BrushGrain,
  BrushSettings,
  BrushWet,
  Contour,
  StrokeBrush,
} from "./document";
import { contourCubics } from "./path";
import { hasVariableWidth, pointWidth, widthAt } from "./stroke";

// Fırça motoru (çekirdek kısmı). Fırçalı çizgi, çizgi boyunca aralıklarla basılan damgalardan
// oluşur. Damgaların yeri, boyutu, açısı ve saydamlığı burada saf olarak hesaplanır; renderer
// yalnızca fırçanın görüntüsünü bu damgalara basar. Rastgele değerler tohumludur: aynı şekil
// ve (kararlı fırçada) her kare aynı çizgiyi verir.

/** Kayıttaki fırça: ad ve varsayılan ayarlar. Görüntüsünü renderer üretir veya yükler. */
export interface BrushDefinition {
  readonly id: string;
  readonly name: string;
  readonly defaults: BrushSettings;
}

/** Düz bir çizgiye en yakın ayarlar; yerleşik fırçalar bunlardan türer. */
export const DEFAULT_BRUSH_SETTINGS: BrushSettings = {
  spacing: 10,
  align: false,
  angleJitter: 0,
  sizeJitter: 0,
  opacityJitter: 0,
  scatter: 0,
  taperStart: 0,
  taperEnd: 0,
  tint: true,
  stable: true,
};

const registry = new Map<string, BrushDefinition>();

/** Yeni fırça kaydeder (yerleşikler aşağıda); kimlik tekil olmalı. */
export function registerBrush(brush: BrushDefinition): void {
  if (registry.has(brush.id)) throw new Error(`Brush already registered: ${brush.id}`);
  registry.set(brush.id, brush);
}

export function getBrush(id: string): BrushDefinition | undefined {
  return registry.get(id);
}

export function listBrushes(): readonly BrushDefinition[] {
  return [...registry.values()];
}

/** Fırçanın varsayılan ayarlarıyla şekil fırçası; fırça bilinmiyorsa `undefined`. */
export function strokeBrush(id: string): StrokeBrush | undefined {
  const brush = getBrush(id);
  return brush && { id: brush.id, settings: brush.defaults };
}

const builtin = (id: string, name: string, settings: Partial<BrushSettings>): BrushDefinition => ({
  id: `builtin:${id}`,
  name,
  defaults: { ...DEFAULT_BRUSH_SETTINGS, ...settings },
});

/** Yerleşik fırçalar, listedeki sırayla. Görüntüleri `@kare/render` üretir. */
export const BUILTIN_BRUSHES: readonly BrushDefinition[] = [
  builtin("soft-round", "Soft Round", { spacing: 8 }),
  builtin("pencil", "Pencil", {
    spacing: 12,
    angleJitter: 180,
    sizeJitter: 0.25,
    opacityJitter: 0.45,
    scatter: 0.08,
  }),
  builtin("ink", "Ink", { spacing: 4, taperStart: 0.15, taperEnd: 0.25 }),
  builtin("chalk", "Chalk", {
    spacing: 22,
    align: true,
    angleJitter: 12,
    sizeJitter: 0.3,
    opacityJitter: 0.3,
    scatter: 0.12,
  }),
  builtin("dots", "Dots", { spacing: 180, sizeJitter: 0.1 }),
];
for (const brush of BUILTIN_BRUSHES) registerBrush(brush);

/** Yerleşik fırça dokusu (v2.26): görüntüsünü `@kare/render` üretir (döşenebilir). */
export interface GrainDefinition {
  readonly id: string;
  readonly name: string;
}

/** Yerleşik fırça dokuları, listedeki sırayla. */
export const BUILTIN_GRAINS: readonly GrainDefinition[] = [
  { id: "builtin:paper", name: "Paper" },
  { id: "builtin:canvas", name: "Canvas" },
  { id: "builtin:noise", name: "Noise" },
  { id: "builtin:rough", name: "Rough" },
];

/** Doku seçilince başlanan ayarlar. */
export const DEFAULT_GRAIN: BrushGrain = {
  textureId: "builtin:paper",
  mode: "paper",
  scale: 1,
  depth: 0.6,
  invert: false,
};

/** Islak boya açılınca başlanan ayarlar: belirgin karışım, az su, tükenmeyen boya. */
export const DEFAULT_WET: BrushWet = { mix: 0.5, dilution: 0.1, charge: 0 };

/**
 * Islak boyada bir damganın alttaki rengi alma oranı: `mix` aralık %25'teki damga başına orandır;
 * damgalar sıklaşınca her biri daha az alır, böylece karışım aralıktan bağımsız kalır.
 */
export function wetPickup(mix: number, spacing: number): number {
  const m = Math.min(1, Math.max(0, mix));
  if (m >= 1) return 1;
  return 1 - (1 - m) ** (Math.max(0.01, spacing) / 25);
}

/** İkili fırça açılınca başlanan ayarlar: tebeşir ucu, iri ve saçılmış (kuru fırça). */
export const DEFAULT_DUAL: BrushDual = {
  brushId: "builtin:chalk",
  mode: "intersect",
  size: 1.2,
  spacing: 30,
  scatter: 0.3,
  angleJitter: 180,
  sizeJitter: 0.3,
};

/** İkinci ucun damga ayarları (aralık, titremeler); kararlılık ana fırçadan. */
function dualSettings(dual: BrushDual, main: BrushSettings): BrushSettings {
  return {
    ...DEFAULT_BRUSH_SETTINGS,
    spacing: dual.spacing,
    scatter: dual.scatter,
    angleJitter: dual.angleJitter,
    sizeJitter: dual.sizeJitter,
    stable: main.stable,
  };
}

/**
 * İkili fırçanın ikinci ucunun damgaları (v2.26): ana çizgiyle aynı konturlar boyunca, kendi
 * çapı ve ayarlarıyla; tohum ana çizgininkinden türer. İkili fırça yoksa boş.
 */
export function brushDualStamps(
  contours: readonly Contour[],
  width: number,
  settings: BrushSettings,
  seed: string,
  frame = 0,
): BrushStamp[] {
  const dual = settings.dual;
  if (!dual) return [];
  return brushStamps(
    contours,
    width * dual.size,
    dualSettings(dual, settings),
    `${seed}~dual`,
    frame,
  );
}

/** Raster izinde ikinci ucun damgaları (v2.26); ikili fırça yoksa boş. */
export function polylineDualStamps(
  points: readonly PolylinePoint[],
  size: number,
  settings: BrushSettings,
  seed: string,
): BrushStamp[] {
  const dual = settings.dual;
  if (!dual) return [];
  return polylineStamps(points, size * dual.size, dualSettings(dual, settings), `${seed}~dual`);
}

/** Bir damga: merkez (katman koordinatında), boyut (çap), açı (radyan), saydamlık (0–1). */
export interface BrushStamp {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly angle: number;
  readonly opacity: number;
}

/** Bir şeklin damga sayısı üst sınırı; aşılırsa aralık büyütülür (performans). */
export const MAX_STAMPS = 20000;
/** İki damga arası en küçük uzaklık (katman birimi); çok ince çizgide sonsuz damga olmasın. */
const MIN_STEP = 0.25;

/** Küçük ve hızlı tohumlu rastgele sayı üreteci (mulberry32): [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Metinden 32 bitlik tohum (FNV-1a). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Konturun yay uzunluğuna göre örneklenmiş noktaları ve birikmiş uzunlukları. */
interface Sampled {
  readonly points: readonly Vec2[];
  /** `lengths[i]`: başlangıçtan `points[i]`'ye uzunluk. */
  readonly lengths: readonly number[];
  /** `widths[i]`: `points[i]`'deki kalınlık çarpanı (noktaların `width` alanından). */
  readonly widths: readonly number[];
  /** Örneklerin koyuluğu (raster izinde kalem basıncı). */
  readonly opacities?: readonly number[];
}

function sampleContour(contour: Contour, step: number): Sampled {
  const points: Vec2[] = [];
  const lengths: number[] = [];
  const widths: number[] = [];
  let total = 0;
  // Düz kalınlıklı konturda kalınlık her yerde 1; nokta başına hesaplamaya gerek yok.
  const variable = hasVariableWidth(contour);
  contourCubics(contour).forEach((cubic, index) => {
    const length = cubicLength(cubic);
    // Damga aralığından sık örnekle ki eğri üzerinde düzgün dağılsın.
    const n = Math.max(1, Math.min(512, Math.ceil(length / Math.max(step / 2, 0.5))));
    for (let i = points.length === 0 ? 0 : 1; i <= n; i++) {
      const p = cubicAt(cubic, i / n);
      const last = points.at(-1);
      if (last) total += Math.hypot(p.x - last.x, p.y - last.y);
      points.push(p);
      lengths.push(total);
      widths.push(variable ? widthAt(contour, index, i / n) : 1);
    }
  });
  if (points.length === 0 && contour.points[0]) {
    points.push(contour.points[0]);
    lengths.push(0);
    widths.push(pointWidth(contour.points[0]));
  }
  return { points, lengths, widths };
}

/** Örneklenmiş yolda `d` uzunluğundaki nokta ve teğet açısı (radyan). */
function pointAt(
  s: Sampled,
  d: number,
  from: number,
): { p: Vec2; angle: number; index: number; width: number } {
  let i = from;
  while (i < s.lengths.length - 2 && (s.lengths[i + 1] ?? 0) < d) i++;
  const a = s.points[i] ?? { x: 0, y: 0 };
  const b = s.points[i + 1] ?? a;
  const la = s.lengths[i] ?? 0;
  const lb = s.lengths[i + 1] ?? la;
  const t = lb > la ? (d - la) / (lb - la) : 0;
  const wa = s.widths[i] ?? 1;
  const wb = s.widths[i + 1] ?? wa;
  return {
    p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
    angle: Math.atan2(b.y - a.y, b.x - a.x),
    index: i,
    width: wa + (wb - wa) * t,
  };
}

/** Açık çizginin başında/sonunda incelme çarpanı (0–1). */
function taper(d: number, length: number, start: number, end: number): number {
  let k = 1;
  if (start > 0 && d < start * length) k = Math.min(k, d / (start * length));
  if (end > 0 && length - d < end * length) k = Math.min(k, (length - d) / (end * length));
  return Math.max(0, k);
}

/**
 * Şeklin konturları boyunca damgalar. `seed` şeklin kimliğinden gelir; fırça kararsızsa
 * (`stable: false`) karenin tam sayı kısmı tohuma katılır ve çizgi her karede değişir.
 * Kapalı konturlarda incelme uygulanmaz. Damga sayısı `MAX_STAMPS`'i aşmaz.
 */
export function brushStamps(
  contours: readonly Contour[],
  width: number,
  settings: BrushSettings,
  seed: string,
  frame = 0,
): BrushStamp[] {
  if (width <= 0) return [];
  let step = Math.max(MIN_STEP, (width * settings.spacing) / 100);
  const lengths = contours.map((c) => contourCubics(c).reduce((sum, k) => sum + cubicLength(k), 0));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total / step > MAX_STAMPS) step = total / MAX_STAMPS;

  const out: BrushStamp[] = [];
  const frameSeed = settings.stable ? "" : `@${Math.floor(frame)}`;
  contours.forEach((contour, index) => {
    const random = seededRandom(hashSeed(`${seed}#${index}${frameSeed}`));
    stampAlong(sampleContour(contour, step), contour.closed, width, settings, step, random, out);
  });
  return out;
}

/** Örneklenmiş yol boyunca damgaları `out`'a ekler (vektör çizgi ve raster iz ortak). */
function stampAlong(
  sampled: Sampled,
  closed: boolean,
  width: number,
  settings: BrushSettings,
  step: number,
  random: () => number,
  out: BrushStamp[],
): void {
  const jitter = (settings.angleJitter * Math.PI) / 180;
  const length = sampled.lengths.at(-1) ?? 0;
  let cursor = 0;
  // Kapalı konturda son damga ilkinin üstüne binmesin.
  const last = closed ? length - step / 2 : length;
  for (let d = 0; d <= last + 1e-9; d += step) {
    const at = pointAt(sampled, d, cursor);
    cursor = at.index;
    // Rastgele değerler her damgada aynı sırayla çekilir (sonuç tekrarlanabilir olsun).
    const rSize = random();
    const rAngle = random();
    const rOpacity = random();
    const rScatter = random();
    const k = closed ? 1 : taper(d, length, settings.taperStart, settings.taperEnd);
    const size = width * at.width * (1 - settings.sizeJitter * rSize) * k;
    if (size <= 0) continue;
    const offset = (rScatter - 0.5) * 2 * settings.scatter * width * at.width;
    const normal = at.angle + Math.PI / 2;
    out.push({
      x: at.p.x + Math.cos(normal) * offset,
      y: at.p.y + Math.sin(normal) * offset,
      size,
      angle: (settings.align ? at.angle : 0) + (rAngle - 0.5) * 2 * jitter,
      opacity: (1 - settings.opacityJitter * rOpacity) * (sampled.opacities?.[at.index] ?? 1),
    });
  }
}

/** Raster izinin bir örneği: konum ve o noktadaki boy çarpanı (basınç, yatıklık). */
export interface PolylinePoint {
  readonly x: number;
  readonly y: number;
  /** Çapın çarpanı (1: tam boy). */
  readonly scale: number;
  /** Damganın koyuluğu (kalem basıncı, 0–1); yoksa 1. */
  readonly opacity?: number;
}

/**
 * Raster fırçası (v2.26): elle çizilen bir iz (kırık çizgi) boyunca damgalar. Vektör çizgiyle
 * aynı ayarları ve hesabı kullanır; aralık çapın yüzdesidir, çap noktaların `scale`'iyle
 * değişir. Tek noktalı iz tek damgadır. Damga sayısı `MAX_STAMPS`'i aşmaz.
 */
export function polylineStamps(
  points: readonly PolylinePoint[],
  size: number,
  settings: BrushSettings,
  seed: string,
): BrushStamp[] {
  if (size <= 0 || points.length === 0) return [];
  const sampled = {
    points: [] as Vec2[],
    lengths: [] as number[],
    widths: [] as number[],
    opacities: [] as number[],
  };
  let total = 0;
  for (const p of points) {
    const last = sampled.points.at(-1);
    if (last) {
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      // Üst üste gelen örnekler yolu uzatmaz, açıyı bozmasın.
      if (d < 1e-6) continue;
      total += d;
    }
    sampled.points.push({ x: p.x, y: p.y });
    sampled.lengths.push(total);
    sampled.widths.push(p.scale);
    sampled.opacities.push(p.opacity ?? 1);
  }
  let step = Math.max(MIN_STEP, (size * settings.spacing) / 100);
  if (total / step > MAX_STAMPS) step = total / MAX_STAMPS;
  const out: BrushStamp[] = [];
  stampAlong(sampled, false, size, settings, step, seededRandom(hashSeed(seed)), out);
  return out;
}
