import { mixColor } from "./animation";
import {
  centeredTransform,
  createVectorLayer,
  type DocumentMeta,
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
 * `time` (saniye; katmanın kendi zamanı) anında yaşayan parçacıklar, doğum sırasıyla (eski
 * önce, yeniler üstte çizilir).
 */
export function simulateParticles(settings: ParticleSettings, time: number): Particle[] {
  const rate = Math.max(0, settings.rate);
  const life = Math.max(0.01, settings.life);
  if (rate === 0) return [];
  const t = time + (settings.preroll ? life : 0);
  if (t < 0) return [];
  const seed = Math.floor(settings.seed) | 0;
  const { emitter } = settings;
  const first = Math.max(0, Math.ceil((t - life) * rate));
  const last = Math.floor(t * rate);
  // Çok parçacıkta en yeniler kalır (eskiler zaten sönmek üzere).
  const from = Math.max(first, last - MAX_PARTICLES + 1);
  const out: Particle[] = [];
  for (let k = from; k <= last; k++) {
    const random = (n: number) => hash(seed, k, n);
    const born = k / rate;
    const lifetime = life * (1 - LIFE_VARIANCE * random(0));
    const age = t - born;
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

export type ParticlePreset = "rain" | "snow" | "dust" | "sparks";

export const PARTICLE_PRESETS: readonly ParticlePreset[] = ["rain", "snow", "dust", "sparks"];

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
  }
}

/** Yeni parçacık katmanı: hazır ayarla, sayfanın ortasında pivotlu. */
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
  };
}
