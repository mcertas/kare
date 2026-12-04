import { channelValue, mixColor } from "./animation";
import {
  type Channel,
  centeredTransform,
  createVectorLayer,
  type DocumentMeta,
  type LayerEffects,
  type ParticleLayer,
  type ParticleSettings,
  type ParticleShape,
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
    const x = emitter.x + random(4) * emitter.width + vx * age + sway;
    const y =
      emitter.y + random(5) * emitter.height + vy * age + 0.5 * settings.gravity * age * age;
    const shrink = 1 - settings.sizeVariance * random(6);
    const size = Math.max(0, (settings.size + (settings.sizeEnd - settings.size) * u) * shrink);
    // Anlık hız doğrultusu (yerçekimiyle eğilir); kare biçiminde kendi dönüşü.
    const fallX = vx;
    const fallY = vy + settings.gravity * age;
    const along = (Math.atan2(fallY, fallX) * 180) / Math.PI;
    const angle =
      settings.shape === "square" ? random(7) * 360 + age * (random(8) - 0.5) * 360 : along;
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
