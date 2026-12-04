import { transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import { channelValue, mixColor } from "./animation";
import { densePolyline } from "./boolean";
import {
  type Channel,
  centeredTransform,
  createVectorLayer,
  type DocumentMeta,
  type LayerEffects,
  type ParticleEmitterShape,
  type ParticleLayer,
  type ParticleSettings,
  type ParticleShape,
  type Shape,
  type VectorLayer,
} from "./document";

// Parçacıklar (v2.24): yağmur, kar, toz, kıvılcım. Benzetim durumsuzdur: `t` anında yaşayan
// parçacıklar, doğum anları (k / rate) ve her parçacığın tohumdan türeyen rastgele sayılarıyla
// doğrudan hesaplanır. Önceki karelere bakılmaz; aynı ayarlar ve kare her zaman aynı sonucu
// verir (evaluate saf kalır) ve oynatma herhangi bir kareden başlayabilir.

/** Çözülmüş bir parçacık, katman koordinatında. */
export interface Particle {
  readonly x: number;
  readonly y: number;
  /** Çap (nokta, kare) ya da kalınlık (çizgi), birim. */
  readonly size: number;
  /** Derece: çizginin ya da karenin yönü. */
  readonly angle: number;
  /** Çizgi biçiminde uzunluk, birim; ötekilerde 0. */
  readonly length: number;
  readonly color: string;
  /** 0–1. */
  readonly alpha: number;
}

/** Aynı anda yaşayabilecek en çok parçacık (çizim hızı için). */
export const MAX_PARTICLES = 5000;

/** Çizgi biçiminde uzunluk: parçacığın bu kadar saniyede aldığı yol (hareket izi). */
const STREAK_SECONDS = 0.04;

/** Ömrün rastgele kısalabileceği oran (her parçacık ömrün %70–100'ü kadar yaşar). */
const LIFE_VARIANCE = 0.3;

/** Kayan nokta hatası olmadan karıştırılmış 32 bitlik tamsayı (Mulberry32 türü). */
function hash(seed: number, k: number, n: number): number {
  let h = (seed * 0x9e3779b1) ^ (k * 0x85ebca77) ^ (n * 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const RAD = Math.PI / 180;

/** Yayıcı şeklinde iki rastgele sayıdan (0–1) bir doğum noktası. */
type ShapeSampler = (u: number, v: number) => Vec2;

/** Alan örneklemede şeklin bölündüğü yatay şerit sayısı. */
const AREA_ROWS = 128;

const SAMPLERS = new WeakMap<ParticleEmitterShape, ShapeSampler | null>();

/** Sıralı toplam dizisinde `target`'ı içeren aralık (ilk sums[i] > target). */
function pick(sums: readonly number[], target: number): number {
  let lo = 0;
  let hi = sums.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((sums[mid] as number) > target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Konturların üstünde, uzunluğa göre düzgün dağılmış nokta. */
function outlineSampler(shape: ParticleEmitterShape): ShapeSampler | null {
  const segments: [Vec2, Vec2][] = [];
  for (const path of shape.paths) {
    const { points } = path;
    const n = points.length;
    if (n === 1) segments.push([points[0] as Vec2, points[0] as Vec2]);
    for (let i = 0; i + 1 < n; i++) segments.push([points[i] as Vec2, points[i + 1] as Vec2]);
    if (path.closed && n > 2) segments.push([points[n - 1] as Vec2, points[0] as Vec2]);
  }
  if (segments.length === 0) return null;
  const sums: number[] = [];
  let total = 0;
  for (const [a, b] of segments) {
    total += Math.hypot(b.x - a.x, b.y - a.y);
    sums.push(total);
  }
  if (total === 0) {
    const [a] = segments[0] as [Vec2, Vec2];
    return () => a;
  }
  return (u) => {
    const at = u * total;
    const i = pick(sums, at);
    const [a, b] = segments[i] as [Vec2, Vec2];
    const start = i > 0 ? (sums[i - 1] as number) : 0;
    const length = (sums[i] as number) - start;
    const t = length > 0 ? (at - start) / length : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
}

/**
 * Kapalı konturların içinde (çift-tek), alana göre düzgün dağılmış nokta. Şekil yatay
 * şeritlere bölünür; her şeridin ortasındaki iç aralıklar uzunluklarıyla tartılır.
 */
function areaSampler(shape: ParticleEmitterShape): ShapeSampler | null {
  const rings = shape.paths.filter((p) => p.closed && p.points.length >= 3).map((p) => p.points);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const p of ring) {
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  }
  if (!(maxY > minY)) return null;
  const row = (maxY - minY) / AREA_ROWS;
  const spans: { y: number; x0: number; x1: number }[] = [];
  for (let r = 0; r < AREA_ROWS; r++) {
    const y = minY + (r + 0.5) * row;
    const xs: number[] = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i] as Vec2;
        const b = ring[(i + 1) % ring.length] as Vec2;
        if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = xs[i] as number;
      const x1 = xs[i + 1] as number;
      if (x1 > x0) spans.push({ y, x0, x1 });
    }
  }
  if (spans.length === 0) return null;
  const sums: number[] = [];
  let total = 0;
  for (const s of spans) {
    total += s.x1 - s.x0;
    sums.push(total);
  }
  return (u, v) => {
    const at = u * total;
    const i = pick(sums, at);
    const s = spans[i] as { y: number; x0: number; x1: number };
    const start = i > 0 ? (sums[i - 1] as number) : 0;
    return { x: s.x0 + Math.min(s.x1 - s.x0, at - start), y: s.y + (v - 0.5) * row };
  };
}

/** Yayıcı şeklin örnekleyicisi (şekil başına önbellekte); örneklenecek bir şey yoksa `null`. */
function shapeSampler(shape: ParticleEmitterShape): ShapeSampler | null {
  if (SAMPLERS.has(shape)) return SAMPLERS.get(shape) ?? null;
  const sampler = (shape.mode === "area" ? areaSampler(shape) : null) ?? outlineSampler(shape);
  SAMPLERS.set(shape, sampler);
  return sampler;
}

/**
 * Seçilen şekillerden yayıcı şekil (v2.24): konturlar katmanın koordinatında çokgene açılır.
 * Dolgulu kapalı şekil varsa alan, yoksa kenar kipiyle başlar. Şekil yoksa `null`.
 */
export function emitterShapeFrom(
  shapes: readonly Shape[],
  matrix?: Mat2D,
): ParticleEmitterShape | null {
  const contours = shapes.flatMap((s) => s.contours).filter((c) => c.points.length > 0);
  if (contours.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of contours) {
    for (const p of c.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  // Adım şeklin boyuna göre: büyük şekilde dosya şişmesin, küçükte eğri kırık görünmesin.
  const step = Math.max(0.5, Math.hypot(maxX - minX, maxY - minY) / 300);
  const paths = contours.map((c) => ({
    points: densePolyline(c, step).map((p) => {
      const q = matrix ? transformPoint(matrix, p) : p;
      return { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 };
    }),
    closed: c.closed,
  }));
  const filled = shapes.some(
    (s) => s.style.fill !== null && s.contours.some((c) => c.closed && c.points.length >= 3),
  );
  return { paths, mode: filled ? "area" : "outline" };
}

/** Yayıcı şeklin kutusu: dikdörtgen yayıcının yerine (katmanın sınırı ve geri dönüşü). */
export function emitterShapeBounds(shape: ParticleEmitterShape): ParticleSettings["emitter"] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const path of shape.paths) {
    for (const p of path.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  if (!(maxX >= minX)) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Seçili şekillerden doğan parçacıklar (v2.24): yeni parçacık katmanı, kaynak katmanın
 * dönüşümüyle (koordinatlar aynı kalır). Parlayan toz gibi başlar; hazır ayar seçilince şekil
 * korunur. Şekil yoksa `null`.
 */
export function createShapeEmitterLayer(
  name: string,
  source: VectorLayer,
  shapes: readonly Shape[],
  meta: Pick<DocumentMeta, "width" | "height">,
): ParticleLayer | null {
  const copy = emitterShapeFrom(shapes);
  if (!copy) return null;
  // Canlı bağ (v2.25): şekiller değişince yayıcı da değişir; kopya yedektir.
  const emitterShape: ParticleEmitterShape = {
    ...copy,
    source: { layerId: source.id, shapeIds: shapes.map((s) => s.id) },
  };
  const layer = createParticleLayer(name, "dust", meta);
  return {
    ...layer,
    transform: source.transform,
    particles: {
      ...layer.particles,
      emitter: emitterShapeBounds(emitterShape),
      emitterShape,
      rate: 60,
      life: 2,
      speed: 15,
      size: 6,
      sizeEnd: 2,
      color: "#ffffff",
      colorEnd: "#ffd45a",
      opacity: 0.9,
    },
  };
}

/**
 * Doğum sayacı. `count(t)`: `t` anına kadar doğan parçacık sayısı (sürekli, artan); `k`
 * parçacık sayaç `k`'ye ulaştığında, `timeOf(k)` anında doğar. Zaman benzetimin zamanıdır
 * (ön çalışma açıksa ömür kadar ileride).
 */
export interface ParticleBirths {
  count(t: number): number;
  timeOf(k: number): number;
}

/** Sabit sıklık: `k`. parçacık `k / rate` anında. */
function constantBirths(rate: number): ParticleBirths {
  return { count: (t) => Math.max(0, t) * rate, timeOf: (k) => k / rate };
}

/** Kanalın kare başına toplam tablosu: `sums[i]` = 0'dan `i`. kareye kadar doğanlar. */
interface BirthTable {
  readonly fps: number;
  readonly seed: string;
  readonly sums: number[];
  readonly rates: number[];
}

const BIRTH_TABLES = new WeakMap<Channel<number>, BirthTable>();

/** Bu karedeki sıklık; eksi değer 0 sayılır. */
const rateAt = (channel: Channel<number>, frame: number, seed: string) =>
  Math.max(0, channelValue(channel, frame, seed) ?? 0);

/**
 * Canlandırılmış sıklık (v2.24): doğumlar sıklığın zaman içindeki toplamını izler, böylece
 * sıklık düşünce yeni doğanlar seyrekleşir ama yaşayanlar ömürlerini tamamlar (yağmur yavaşça
 * diner). Sıklık her karede okunur, iki kare arasında ortalaması alınır. 0. kareden önce (ön
 * çalışma) 0. karenin sıklığı geçerlidir. Tablo kanal başına önbellekte büyür; kanal değişmez
 * veri olduğundan önbellek hep doğrudur ve kare sırası sonucu değiştirmez.
 */
export function channelBirths(
  channel: Channel<number>,
  fps: number,
  seed: string,
  settings: Pick<ParticleSettings, "preroll" | "life">,
): ParticleBirths {
  let table = BIRTH_TABLES.get(channel);
  if (!table || table.fps !== fps || table.seed !== seed) {
    table = { fps, seed, sums: [0], rates: [rateAt(channel, 0, seed)] };
    BIRTH_TABLES.set(channel, table);
  }
  const { sums, rates } = table;
  const grow = (frame: number) => {
    while (sums.length <= frame) {
      const i = sums.length;
      rates.push(rateAt(channel, i, seed));
      sums.push(
        (sums[i - 1] as number) + ((rates[i - 1] as number) + (rates[i] as number)) / 2 / fps,
      );
    }
  };
  // 0. kareden önce yalnızca ön çalışmada doğum olur, 0. karenin sıklığıyla.
  const start = settings.preroll ? (rates[0] as number) : 0;
  const offset = settings.preroll ? Math.max(0.01, settings.life) : 0;
  // Sayaç yarım parçacıkla başlar: sıklık 0'dan başlarsa 0. karede tek başına parçacık doğmaz.
  const total = (time: number) => {
    if (time <= 0) return time * start;
    const f = time * fps;
    const i = Math.floor(f);
    grow(i + 1);
    const a = sums[i] as number;
    return a + ((sums[i + 1] as number) - a) * (f - i);
  };
  const inverse = (n: number) => {
    if (n <= 0) return start > 0 ? n / start : -Infinity;
    // İlk sums[i + 1] >= n olan aralık (sayaç artandır; tablo count çağrısıyla büyümüştür).
    let lo = 0;
    let hi = sums.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((sums[mid + 1] as number) < n) lo = mid + 1;
      else hi = mid;
    }
    const a = sums[lo] as number;
    const b = sums[lo + 1] as number;
    return (lo + (b > a ? (n - a) / (b - a) : 0)) / fps;
  };
  return {
    count: (t) => total(t - offset) + 0.5,
    timeOf: (k) => inverse(k - 0.5) + offset,
  };
}

/**
 * `time` (saniye; katmanın kendi zamanı) anında yaşayan parçacıklar, doğum sırasıyla (eski
 * önce, yeniler üstte çizilir). `births` verilmezse sıklık sabittir (`settings.rate`).
 */
export function simulateParticles(
  settings: ParticleSettings,
  time: number,
  births?: ParticleBirths,
): Particle[] {
  const rate = Math.max(0, settings.rate);
  const life = Math.max(0.01, settings.life);
  if (!births && rate === 0) return [];
  const t = time + (settings.preroll ? life : 0);
  if (t < 0) return [];
  const born = births ?? constantBirths(rate);
  const seed = Math.floor(settings.seed) | 0;
  const { emitter } = settings;
  const sampler = settings.emitterShape ? shapeSampler(settings.emitterShape) : null;
  // Ön çalışmada canlandırılmış sıklığın sayacı 0. kareden önce eksiye iner (eksi k geçerli).
  const first = Math.ceil(born.count(t - life));
  const last = Math.floor(born.count(t));
  // Çok parçacıkta en yeniler kalır (eskiler zaten sönmek üzere).
  const from = Math.max(first, last - MAX_PARTICLES + 1);
  const out: Particle[] = [];
  for (let k = from; k <= last; k++) {
    const random = (n: number) => hash(seed, k, n);
    const lifetime = life * (1 - LIFE_VARIANCE * random(0));
    const age = t - born.timeOf(k);
    if (age < 0 || age > lifetime) continue;
    const u = age / lifetime;
    const heading = (settings.direction + (random(1) - 0.5) * settings.spread) * RAD;
    const speed = settings.speed * (1 + (random(2) * 2 - 1) * settings.speedVariance);
    const vx = Math.cos(heading) * speed;
    const vy = Math.sin(heading) * speed;
    // Salınım: yana, parçacığa özgü evreyle, saniyede yaklaşık yarım tur.
    const sway = settings.wobble * Math.sin(age * Math.PI + random(3) * 2 * Math.PI);
    const start = sampler
      ? sampler(random(4), random(5))
      : { x: emitter.x + random(4) * emitter.width, y: emitter.y + random(5) * emitter.height };
    const x = start.x + vx * age + sway;
    const y = start.y + vy * age + 0.5 * settings.gravity * age * age;
    const shrink = 1 - settings.sizeVariance * random(6);
    const size = Math.max(0, (settings.size + (settings.sizeEnd - settings.size) * u) * shrink);
    // Anlık hız doğrultusu (yerçekimiyle eğilir); kare biçiminde kendi dönüşü.
    const fallX = vx;
    const fallY = vy + settings.gravity * age;
    const along = (Math.atan2(fallY, fallX) * 180) / Math.PI;
    // Kare ve dönen çizim parçacık kendi çevresinde döner; ötekiler gittiği yöne bakar.
    const spins = settings.sprite ? settings.sprite.align === "spin" : settings.shape === "square";
    const angle = spins ? random(7) * 360 + age * (random(8) - 0.5) * 360 : along;
    const length =
      settings.shape === "streak" ? size + Math.hypot(fallX, fallY) * STREAK_SECONDS : 0;
    const fade = settings.fade ? Math.min(1, u / 0.1, (1 - u) / 0.3) : 1;
    out.push({
      x,
      y,
      size,
      angle,
      length,
      color: mixColor(settings.color, settings.colorEnd, u),
      alpha: Math.max(0, Math.min(1, settings.opacity * fade)),
    });
  }
  return out;
}

export type ParticlePreset = "rain" | "snow" | "dust" | "sparks" | "fire" | "smoke";

export const PARTICLE_PRESETS: readonly ParticlePreset[] = [
  "rain",
  "snow",
  "dust",
  "sparks",
  "fire",
  "smoke",
];

/**
 * Hazır ayarın katmana eklediği efektler (v2.24): ateş ve duman sert noktalardan oluşur;
 * bulanıklık onları alev ve buluta çevirir, ateşin ışıması çevresini aydınlatır. Öteki hazır
 * ayarların efekti yoktur.
 */
export function particlePresetEffects(preset: ParticlePreset): LayerEffects | null {
  switch (preset) {
    case "fire":
      return { blur: 8, glow: { color: "#ff7a1a", blur: 40, opacity: 0.55 } };
    case "smoke":
      return { blur: 14 };
    default:
      return null;
  }
}

/**
 * Hazır ayarlar, sayfa boyutuna göre. Yayıcı alanı katman koordinatında, sayfa ile aynı
 * (yeni katmanın dönüşümü kimliktir).
 */
export function particlePreset(
  preset: ParticlePreset,
  meta: Pick<DocumentMeta, "width" | "height">,
): ParticleSettings {
  const { width, height } = meta;
  const base = {
    speedVariance: 0.2,
    wobble: 0,
    sizeVariance: 0.4,
    opacity: 1,
    fade: true,
    seed: 1,
    preroll: true,
  };
  const top = { x: -width * 0.1, y: -40, width: width * 1.2, height: 0 };
  switch (preset) {
    case "rain":
      return {
        ...base,
        emitter: top,
        rate: 260,
        life: (height + 80) / 1400 / 0.7,
        speed: 1400,
        speedVariance: 0.1,
        direction: 100,
        spread: 2,
        gravity: 0,
        size: 3,
        sizeEnd: 3,
        sizeVariance: 0.3,
        color: "#a9c4e8",
        colorEnd: "#a9c4e8",
        opacity: 0.7,
        fade: false,
        shape: "streak" as ParticleShape,
      };
    case "snow":
      return {
        ...base,
        emitter: top,
        rate: 50,
        life: (height + 80) / 110 / 0.7,
        speed: 110,
        speedVariance: 0.3,
        direction: 90,
        spread: 20,
        gravity: 0,
        wobble: 30,
        size: 9,
        sizeEnd: 9,
        sizeVariance: 0.6,
        color: "#ffffff",
        colorEnd: "#ffffff",
        opacity: 0.9,
        shape: "dot" as ParticleShape,
      };
    case "dust":
      return {
        ...base,
        emitter: { x: 0, y: 0, width, height },
        rate: 25,
        life: 5,
        speed: 12,
        speedVariance: 0.8,
        direction: 0,
        spread: 360,
        gravity: 0,
        wobble: 12,
        size: 4,
        sizeEnd: 4,
        sizeVariance: 0.7,
        color: "#e8d9b0",
        colorEnd: "#e8d9b0",
        opacity: 0.6,
        shape: "dot" as ParticleShape,
      };
    case "sparks":
      return {
        ...base,
        emitter: { x: width / 2, y: height * 0.7, width: 0, height: 0 },
        rate: 90,
        life: 0.9,
        speed: 420,
        speedVariance: 0.4,
        direction: -90,
        spread: 70,
        gravity: 900,
        size: 9,
        sizeEnd: 2,
        sizeVariance: 0.3,
        color: "#ffe08a",
        colorEnd: "#ff5a1f",
        shape: "streak" as ParticleShape,
        preroll: false,
      };
    case "fire":
      // Sayfanın altında, ortada küçük bir ocak: büyük sarı noktalar yükselirken küçülür,
      // kızarır ve söner; eksi yerçekimi yükselişi hızlandırır.
      return {
        ...base,
        emitter: { x: width / 2 - 60, y: height * 0.85, width: 120, height: 0 },
        rate: 160,
        life: 1.2,
        speed: 150,
        speedVariance: 0.4,
        direction: -90,
        spread: 24,
        gravity: -220,
        wobble: 10,
        size: 56,
        sizeEnd: 6,
        sizeVariance: 0.4,
        color: "#ffd45a",
        colorEnd: "#e8361b",
        opacity: 0.85,
        shape: "dot" as ParticleShape,
      };
    case "smoke":
      // Ateşin biraz üstünden: seyrek, yavaş, salınarak yükselen ve büyüyen gri bulutlar.
      return {
        ...base,
        emitter: { x: width / 2 - 30, y: height * 0.75, width: 60, height: 0 },
        rate: 16,
        life: 5,
        speed: 70,
        speedVariance: 0.3,
        direction: -90,
        spread: 30,
        gravity: -12,
        wobble: 40,
        size: 40,
        sizeEnd: 220,
        sizeVariance: 0.3,
        color: "#6b6b6b",
        colorEnd: "#bdbdbd",
        opacity: 0.35,
        shape: "dot" as ParticleShape,
      };
  }
}

/** Yeni parçacık katmanı: hazır ayarla (ve efektleriyle), sayfanın ortasında pivotlu. */
export function createParticleLayer(
  name: string,
  preset: ParticlePreset,
  meta: Pick<DocumentMeta, "width" | "height">,
): ParticleLayer {
  const { shapes: _shapes, type: _type, ...base } = createVectorLayer(name);
  void _shapes;
  void _type;
  return {
    ...base,
    type: "particles",
    transform: centeredTransform(meta),
    particles: particlePreset(preset, meta),
    ...(particlePresetEffects(preset) ? { effects: particlePresetEffects(preset) ?? {} } : {}),
  };
}

/**
 * Çizim parçacığın dönüşümü (v2.25): kaynak şekillerin koordinatından parçacık katmanının
 * koordinatına. Şekillerin kutusunun merkezi parçacığın yerine gelir, açısıyla döner ve büyük
 * kenarı parçacığın boyutu olur.
 */
export function particleMatrix(particle: Particle, center: Vec2, size: number): Mat2D {
  const k = particle.size / Math.max(size, 1e-9);
  const a = (particle.angle * Math.PI) / 180;
  const c = Math.cos(a) * k;
  const s = Math.sin(a) * k;
  return [
    c,
    s,
    -s,
    c,
    particle.x - (c * center.x - s * center.y),
    particle.y - (s * center.x + c * center.y),
  ];
}
