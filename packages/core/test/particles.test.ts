import { describe, expect, it } from "vitest";
import {
  copyLayer,
  createDocument,
  createParticleLayer,
  evaluate,
  layerLocalBounds,
  MAX_PARTICLES,
  particlePreset,
  pasteLayer,
  setLayerTiming,
  setParticleSettings,
  simulateParticles,
  type KareDocument,
  type ParticleSettings,
  type ResolvedParticleLayer,
} from "../src";

// Parçacıklar (v2.24).

const meta = { width: 800, height: 600 };

/** Aşağı düşen, yayılmasız, tek noktadan çıkan basit akış. */
const stream: ParticleSettings = {
  ...particlePreset("snow", meta),
  emitter: { x: 100, y: 0, width: 0, height: 0 },
  rate: 10,
  life: 2,
  speed: 100,
  speedVariance: 0,
  direction: 90,
  spread: 0,
  gravity: 0,
  wobble: 0,
  sizeVariance: 0,
  fade: false,
  preroll: false,
};

function doc(settings: ParticleSettings = stream): { doc: KareDocument; id: string } {
  const layer = { ...createParticleLayer("P", "snow", meta), id: "p", particles: settings };
  return { doc: { ...createDocument({ ...meta, fps: 10 }), layers: [layer] }, id: "p" };
}

const resolved = (d: KareDocument, frame: number) =>
  evaluate(d, frame).layers.find((l) => l.id === "p") as ResolvedParticleLayer;

describe("parçacık benzetimi", () => {
  it("doğum anları ve ömür: t anında yaşayan parçacıklar ve yerleri", () => {
    // 1. saniyede: 0, 0.1 … 1.0'da doğan 11 parçacık; ilki 100 birim aşağıda.
    const at = simulateParticles(stream, 1);
    expect(at.length).toBeGreaterThanOrEqual(8);
    expect(at.length).toBeLessThanOrEqual(11);
    const newest = at.at(-1);
    expect(newest?.x).toBeCloseTo(100);
    expect(newest?.y).toBeCloseTo(0);
    for (const p of at) expect(p.y).toBeGreaterThanOrEqual(0);
    // Ömür en çok 2 saniye: 3. saniyede 1. saniyeden önce doğan kalmaz.
    expect(simulateParticles(stream, 3).every((p) => p.y <= 200 + 1e-9)).toBe(true);
  });

  it("aynı ayar ve zaman her zaman aynı sonucu verir; tohum deseni değiştirir", () => {
    const spread = { ...stream, spread: 90, speedVariance: 0.5 };
    expect(simulateParticles(spread, 1.3)).toEqual(simulateParticles(spread, 1.3));
    expect(simulateParticles({ ...spread, seed: 7 }, 1.3)).not.toEqual(
      simulateParticles(spread, 1.3),
    );
  });

  it("önceden başlama: 0. anda parçacıklar zaten yolda", () => {
    expect(simulateParticles(stream, 0)).toHaveLength(1);
    const pre = simulateParticles({ ...stream, preroll: true }, 0);
    expect(pre.length).toBeGreaterThan(10);
    expect(Math.max(...pre.map((p) => p.y))).toBeGreaterThan(100);
  });

  it("yerçekimi yolu büker; çizgi biçimi hız doğrultusunda uzanır", () => {
    const sparks = { ...stream, direction: 0, gravity: 200, shape: "streak" as const };
    const p = simulateParticles(sparks, 1)[0];
    // 1 saniye sonra: x = 100 + 100, y = ½·200·1² = 100; hız (100, 200): açı atan2(200, 100).
    expect(p?.x).toBeCloseTo(200);
    expect(p?.y).toBeCloseTo(100);
    expect(p?.angle).toBeCloseTo((Math.atan2(200, 100) * 180) / Math.PI);
    expect(p?.length ?? 0).toBeGreaterThan(p?.size ?? 0);
  });

  it("sönme ve renk karışımı ömre göre", () => {
    const fading = { ...stream, fade: true, color: "#000000", colorEnd: "#ffffff" };
    const at = simulateParticles(fading, 1.5);
    const oldest = at[0];
    const newest = at.at(-1);
    expect(newest?.alpha).toBeLessThan(0.5);
    expect(oldest?.color).not.toBe("#000000");
  });

  it("en çok MAX_PARTICLES parçacık", () => {
    const flood = { ...stream, rate: 100_000, life: 10 };
    expect(simulateParticles(flood, 5).length).toBeLessThanOrEqual(MAX_PARTICLES);
  });
});

describe("parçacık katmanı", () => {
  it("sahnede katmanın kendi zamanıyla çözülür; katman zamanı benzetimi kaydırır", () => {
    const { doc: d } = doc();
    expect(resolved(d, 10).particles).toEqual(simulateParticles(stream, 1));
    const shifted = setLayerTiming(d, "p", { offset: 5, speed: 1 }).apply(d);
    expect(resolved(shifted, 15).particles).toEqual(simulateParticles(stream, 1));
  });

  it("ayar komutu geri alınır; kopyası yeni kimlikle aynı ayarları taşır", () => {
    const { doc: d } = doc();
    const command = setParticleSettings(d, "p", { rate: 50 });
    const next = command.apply(d);
    const layer = next.layers[0];
    expect(layer?.type === "particles" && layer.particles.rate).toBe(50);
    expect(command.revert(next)).toEqual(d);
    const clip = copyLayer(d, "p");
    if (!clip) throw new Error("no clip");
    const pasted = pasteLayer(d, clip, null, 1);
    const after = pasted.command.apply(d);
    const copy = after.layers.find((l) => l.id === pasted.layerId);
    expect(copy?.type === "particles" && copy.particles).toEqual(stream);
  });

  it("sınırı yayıcı alanıdır (noktada küçük bir kutu)", () => {
    const { doc: d } = doc();
    const layer = d.layers[0];
    if (!layer) throw new Error("no layer");
    expect(layerLocalBounds(layer)).toEqual({ x: 92, y: -8, width: 16, height: 16 });
  });

  it("hazır ayarlar sayfa boyutuna göre", () => {
    const rain = particlePreset("rain", meta);
    expect(rain.emitter.width).toBeGreaterThan(meta.width);
    expect(rain.shape).toBe("streak");
    expect(particlePreset("sparks", meta).gravity).toBeGreaterThan(0);
  });
});
