import { describe, expect, it } from "vitest";
import {
  applyParticlePreset,
  copyLayer,
  createShapeEmitterLayer,
  createVectorLayer,
  DEFAULT_STYLE,
  emitterShapeBounds,
  emitterShapeFrom,
  createDocument,
  createParticleLayer,
  evaluate,
  layerLocalBounds,
  MAX_PARTICLES,
  particlePreset,
  particlePresetEffects,
  particleMatrix,
  pasteLayer,
  setLayerTiming,
  setLayerValues,
  setParticleSettings,
  simulateParticles,
  type KareDocument,
  type ParticleEmitterShape,
  type ParticleSettings,
  type Shape,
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

  it("ateş ve duman yükselir; ateş küçülüp kızarır, duman büyür", () => {
    const fire = particlePreset("fire", meta);
    const smoke = particlePreset("smoke", meta);
    for (const preset of [fire, smoke]) {
      expect(preset.direction).toBe(-90);
      expect(preset.gravity).toBeLessThan(0);
      const at = simulateParticles(preset, 2);
      expect(at.length).toBeGreaterThan(0);
      // Hepsi yayıcının üstünde (yükseliyor).
      for (const p of at) expect(p.y).toBeLessThanOrEqual(preset.emitter.y + 1e-9);
    }
    expect(fire.sizeEnd).toBeLessThan(fire.size);
    expect(smoke.sizeEnd).toBeGreaterThan(smoke.size);
    expect(particlePresetEffects("fire")?.glow).toBeDefined();
    expect(particlePresetEffects("smoke")?.blur).toBeGreaterThan(0);
    expect(particlePresetEffects("rain")).toBeNull();
  });

  it("hazır ayar komutu deseni ve öteki efektleri korur, efekt ekler; geri alınır", () => {
    const base = doc({ ...stream, seed: 9 }).doc;
    const layer = base.layers[0];
    if (!layer) throw new Error("no layer");
    const d: KareDocument = { ...base, layers: [{ ...layer, effects: { hue: 30 } }] };
    const command = applyParticlePreset(d, "p", "fire");
    const next = command.apply(d);
    const fire = next.layers[0];
    if (fire?.type !== "particles") throw new Error("no layer");
    expect(fire.particles.seed).toBe(9);
    expect(fire.particles.colorEnd).toBe(particlePreset("fire", d.meta).colorEnd);
    expect(fire.effects).toMatchObject({ hue: 30, blur: 8 });
    // Önceki hazır ayarın eklediği efektler kalkar, kullanıcınınkiler kalır.
    const rain = applyParticlePreset(next, "p", "rain").apply(next).layers[0];
    expect(rain?.effects).toEqual({ hue: 30 });
    const smoke = applyParticlePreset(next, "p", "smoke").apply(next).layers[0];
    expect(smoke?.effects).toEqual({ hue: 30, blur: 14 });
    // Değiştirilmiş ışıma kullanıcınındır, korunur.
    const tuned: KareDocument = {
      ...next,
      layers: [
        {
          ...fire,
          effects: { ...fire.effects, glow: { color: "#ffffff", blur: 40, opacity: 0.55 } },
        },
      ],
    };
    const kept = applyParticlePreset(tuned, "p", "rain").apply(tuned).layers[0];
    expect(kept?.effects).toEqual({ hue: 30, glow: { color: "#ffffff", blur: 40, opacity: 0.55 } });
    // Hiç efekt kalmazsa alan da kalkar.
    const plain = applyParticlePreset(d, "p", "fire").apply(d);
    const bare: KareDocument = {
      ...plain,
      layers: plain.layers.map((l) => ({ ...l, effects: particlePresetEffects("fire") ?? {} })),
    };
    expect(applyParticlePreset(bare, "p", "snow").apply(bare).layers[0]?.effects).toBeUndefined();
    expect(command.revert(next)).toEqual(d);
    // Yeni katman hazır ayarın efektleriyle başlar.
    expect(createParticleLayer("S", "smoke", meta).effects).toEqual({ blur: 14 });
    expect(createParticleLayer("R", "rain", meta).effects).toBeUndefined();
  });
});

describe("canlandırılmış sıklık (v2.24)", () => {
  /** Sıklık kanalı: anahtarlar [kare, değer]; doğrusal geçiş. */
  const withRate = (d: KareDocument, keys: [number, number][]): KareDocument => ({
    ...d,
    animation: {
      ...d.animation,
      layers: {
        p: {
          rate: { keys: keys.map(([frame, value]) => ({ frame, value, interpolation: "linear" })) },
        },
      },
    },
  });
  const count = (d: KareDocument, frame: number) => resolved(d, frame).particles.length;

  it("sabit kanal sabit sıklıkla aynı sayıda parçacık verir", () => {
    const base = doc();
    const keyed = withRate(base.doc, [[0, 10]]);
    for (const frame of [5, 15, 30]) {
      expect(Math.abs(count(keyed, frame) - count(base.doc, frame))).toBeLessThanOrEqual(1);
    }
  });

  it("sıklık 0'a inince yeni doğum biter, yaşayanlar ömrünü tamamlar", () => {
    // 10 fps: 0–20. karede 10/s, 20–30 arasında 0'a iner; ömür en çok 2 s (20 kare).
    const d = withRate(doc().doc, [
      [20, 10],
      [30, 0],
    ]);
    const before = count(d, 20);
    expect(before).toBeGreaterThan(10);
    // Sıklık düşerken parçacıklar hâlâ yaşıyor ve en yenisi tepeye yakın değil.
    const fading = resolved(d, 35).particles;
    expect(fading.length).toBeGreaterThan(0);
    expect(Math.min(...fading.map((p) => p.y))).toBeGreaterThan(30);
    // Ömür bitince hiç kalmaz.
    expect(count(d, 60)).toBe(0);
  });

  it("sıklık 0'dan başlarsa 0. karede parçacık yok; artınca doğar", () => {
    const d = withRate(doc().doc, [
      [0, 0],
      [10, 20],
    ]);
    expect(count(d, 0)).toBe(0);
    expect(count(d, 2)).toBeLessThanOrEqual(1);
    expect(count(d, 15)).toBeGreaterThan(10);
  });

  it("kare sırası sonucu değiştirmez (önbellek)", () => {
    const keys: [number, number][] = [
      [0, 5],
      [10, 30],
      [25, 2],
    ];
    const forward = withRate(doc().doc, keys);
    const backward = withRate(doc().doc, keys);
    const a = [40, 5, 22].map((f) => resolved(forward, f).particles);
    const b = [5, 22, 40].map((f) => resolved(backward, f).particles);
    expect(a).toEqual([b[2], b[0], b[1]]);
  });

  it("ön çalışma 0. karenin sıklığıyla doludur", () => {
    const d = withRate(doc({ ...stream, preroll: true }).doc, [
      [0, 10],
      [20, 0],
    ]);
    expect(count(d, 0)).toBeGreaterThan(10);
  });

  it("0. karede ayar değeri, sonra anahtar yazılır; geri alınır", () => {
    const { doc: d } = doc();
    const at0 = setLayerValues(d, "p", { rate: 40 }, 0).apply(d);
    const layer0 = at0.layers[0];
    expect(layer0?.type === "particles" && layer0.particles.rate).toBe(40);
    expect(at0.animation.layers["p"]).toBeUndefined();
    const keyed = setLayerValues(at0, "p", { rate: 0 }, 20);
    const after = keyed.apply(at0);
    expect(after.animation.layers["p"]?.rate?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, 40],
      [20, 0],
    ]);
    expect(keyed.revert(after)).toEqual(at0);
  });
});

describe("şekil yayıcı (v2.24)", () => {
  /** 100×100 kare, (200, 300)'de; kapalı ve dolgulu. */
  const square = (fill: string | null = "#ff0000"): Shape => ({
    id: "s",
    style: { ...DEFAULT_STYLE, fill },
    contours: [
      {
        id: "c",
        closed: true,
        points: [
          {
            id: "a",
            x: 200,
            y: 300,
            mode: "corner",
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
          },
          {
            id: "b",
            x: 300,
            y: 300,
            mode: "corner",
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
          },
          {
            id: "d",
            x: 300,
            y: 400,
            mode: "corner",
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
          },
          {
            id: "e",
            x: 200,
            y: 400,
            mode: "corner",
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
          },
        ],
      },
    ],
  });
  /** Hareketsiz, yeni doğmuş parçacıklar: doğum yerleri. */
  const still: ParticleSettings = { ...stream, speed: 0, rate: 400, life: 0.5, preroll: true };

  it("dolgulu şekilde içinde, dolgusuzda kenarında doğar", () => {
    const area = emitterShapeFrom([square()]);
    expect(area?.mode).toBe("area");
    const inside = simulateParticles({ ...still, emitterShape: area ?? undefined }, 1);
    expect(inside.length).toBeGreaterThan(100);
    for (const p of inside) {
      expect(p.x).toBeGreaterThanOrEqual(200 - 1e-6);
      expect(p.x).toBeLessThanOrEqual(300 + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(300 - 1);
      expect(p.y).toBeLessThanOrEqual(400 + 1);
    }
    // İç kısma da düşer (yalnızca kenara değil).
    expect(inside.some((p) => Math.abs(p.x - 250) < 25 && Math.abs(p.y - 350) < 25)).toBe(true);

    const outline = emitterShapeFrom([square(null)]);
    expect(outline?.mode).toBe("outline");
    const edge = simulateParticles({ ...still, emitterShape: outline ?? undefined }, 1);
    for (const p of edge) {
      const onSide =
        Math.min(
          Math.abs(p.x - 200),
          Math.abs(p.x - 300),
          Math.abs(p.y - 300),
          Math.abs(p.y - 400),
        ) < 1e-6;
      expect(onSide).toBe(true);
    }
  });

  it("yeni katman kaynağın dönüşümünü alır; sınır şeklin kutusu; hazır ayar şekli korur", () => {
    const source = {
      ...createVectorLayer("Logo"),
      transform: { x: 10, y: 20, rotation: 30, scaleX: 2, scaleY: 2, pivotX: 0, pivotY: 0 },
      shapes: [square()],
    };
    const layer = createShapeEmitterLayer("P", source, source.shapes, meta);
    if (!layer) throw new Error("katman yok");
    expect(layer.transform).toEqual(source.transform);
    expect(layer.particles.emitter).toEqual({ x: 200, y: 300, width: 100, height: 100 });
    expect(layerLocalBounds(layer)).toEqual({ x: 200, y: 300, width: 100, height: 100 });
    expect(emitterShapeBounds(layer.particles.emitterShape as ParticleEmitterShape)).toEqual(
      layer.particles.emitter,
    );

    const d: KareDocument = { ...createDocument(meta), layers: [{ ...layer, id: "p" }] };
    const fired = applyParticlePreset(d, "p", "fire").apply(d).layers[0];
    if (fired?.type !== "particles") throw new Error("katman yok");
    expect(fired.particles.emitterShape).toBe(layer.particles.emitterShape);
    expect(fired.particles.gravity).toBe(particlePreset("fire", meta).gravity);

    // Dikdörtgene dönmek alanı kaldırır.
    const plain = setParticleSettings(d, "p", { emitterShape: undefined }).apply(d).layers[0];
    expect(plain?.type === "particles" && "emitterShape" in plain.particles).toBe(false);
  });

  it("şekil yoksa yayıcı yok", () => {
    expect(emitterShapeFrom([])).toBeNull();
  });
});

describe("çizim parçacık (v2.25)", () => {
  /** 20×10'luk yaprak (40, 60)'ta; gizli vektör katmanı. */
  function withLeaf(align: "spin" | "heading") {
    const leaf = {
      ...createVectorLayer("Leaf"),
      id: "leaf",
      visible: false,
      shapes: [
        {
          id: "s",
          style: { ...DEFAULT_STYLE, fill: "#33aa33" },
          contours: [
            {
              id: "c",
              closed: true,
              points: [
                [30, 55],
                [50, 55],
                [50, 65],
                [30, 65],
              ].map(([x, y], i) => ({
                id: `p${i}`,
                x: x as number,
                y: y as number,
                mode: "corner" as const,
                handleIn: { x: 0, y: 0 },
                handleOut: { x: 0, y: 0 },
              })),
            },
          ],
        },
      ],
    };
    const { doc: base } = doc({ ...stream, sprite: { layerId: "leaf", align } });
    return { ...base, layers: [leaf, ...base.layers] };
  }

  it("kaynak katmanın şekilleri, kutusunun merkezi ve büyük kenarıyla çözülür (gizliyken de)", () => {
    const layer = resolved(withLeaf("spin"), 10);
    expect(layer.sprite?.shapes).toHaveLength(1);
    expect(layer.sprite?.center).toEqual({ x: 40, y: 60 });
    expect(layer.sprite?.size).toBe(20);
  });

  it("katman yoksa çizim yok (biçimiyle çizilir)", () => {
    const { doc: d } = doc({ ...stream, sprite: { layerId: "gone", align: "spin" } });
    expect(resolved(d, 10).sprite).toBeUndefined();
  });

  it("gittiği yöne bakan çizim hız doğrultusunda; dönen her parçacıkta başka açı", () => {
    // Akış aşağı (90°) iner: yöne bakan parçacığın açısı 90.
    const heading = resolved(withLeaf("heading"), 10).particles;
    for (const p of heading) expect(p.angle).toBeCloseTo(90);
    const spin = resolved(withLeaf("spin"), 10).particles;
    expect(new Set(spin.map((p) => Math.round(p.angle))).size).toBeGreaterThan(1);
  });

  it("dönüşüm: kaynağın merkezi parçacığın yerine, büyük kenar boyuta", () => {
    const m = particleMatrix(
      { x: 100, y: 200, size: 10, angle: 90, length: 0, color: "#000000", alpha: 1 },
      { x: 40, y: 60 },
      20,
    );
    const apply = (x: number, y: number) => ({
      x: m[0] * x + m[2] * y + m[4],
      y: m[1] * x + m[3] * y + m[5],
    });
    expect(apply(40, 60).x).toBeCloseTo(100);
    expect(apply(40, 60).y).toBeCloseTo(200);
    // Merkezden 20 birim sağdaki nokta: yarı ölçek ve 90° dönüşle 10 birim aşağıda.
    expect(apply(60, 60).x).toBeCloseTo(100);
    expect(apply(60, 60).y).toBeCloseTo(210);
  });
});

describe("canlı şekil yayıcı (v2.25)", () => {
  const point = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    mode: "corner" as const,
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
  });
  /** (x0, y0)'da 100×100 dolgulu kare. */
  const square = (x0: number, y0: number): Shape => ({
    id: "sq",
    style: { ...DEFAULT_STYLE, fill: "#ff0000" },
    contours: [
      {
        id: "c",
        closed: true,
        points: [
          point("a", x0, y0),
          point("b", x0 + 100, y0),
          point("d", x0 + 100, y0 + 100),
          point("e", x0, y0 + 100),
        ],
      },
    ],
  });
  /** Kaynak katman ve ondan yaratılan, hareketsiz parçacıklı yayıcı. */
  function setup(): KareDocument {
    const source = { ...createVectorLayer("Logo"), id: "logo", shapes: [square(100, 100)] };
    const made = createShapeEmitterLayer("P", source, source.shapes, meta);
    if (!made) throw new Error("yayıcı yok");
    const emitter = {
      ...made,
      id: "p",
      particles: { ...made.particles, speed: 0, wobble: 0, rate: 300, life: 0.5, preroll: true },
    };
    return { ...createDocument({ ...meta, fps: 10 }), layers: [source, emitter] };
  }
  const inside = (d: KareDocument, x0: number, y0: number) =>
    resolved(d, 5).particles.every(
      (p) => p.x >= x0 - 1e-6 && p.x <= x0 + 100 + 1e-6 && p.y >= y0 - 1 && p.y <= y0 + 101,
    );

  it("yaratılan yayıcı kaynağa bağlı; parçacıklar karenin içinde", () => {
    const d = setup();
    const layer = d.layers[1];
    expect(layer?.type === "particles" && layer.particles.emitterShape?.source).toEqual({
      layerId: "logo",
      shapeIds: ["sq"],
    });
    expect(resolved(d, 5).particles.length).toBeGreaterThan(50);
    expect(inside(d, 100, 100)).toBe(true);
  });

  it("şekil taşınınca yayıcı da taşınır", () => {
    const d = setup();
    const moved: KareDocument = {
      ...d,
      layers: d.layers.map((l) => (l.id === "logo" ? { ...l, shapes: [square(400, 300)] } : l)),
    };
    expect(inside(moved, 400, 300)).toBe(true);
  });

  it("kaynak katman kaydırılınca yayıcı onu izler", () => {
    const d = setup();
    const shifted: KareDocument = {
      ...d,
      layers: d.layers.map((l) =>
        l.id === "logo" ? { ...l, transform: { ...l.transform, x: l.transform.x + 50 } } : l,
      ),
    };
    // Parçacık katmanının koordinatında kare 50 birim sağa kaydı.
    expect(inside(shifted, 150, 100)).toBe(true);
  });

  it("şekil silinince oluşturulduğu andaki kopya kullanılır", () => {
    const d = setup();
    const emptied: KareDocument = {
      ...d,
      layers: d.layers.map((l) => (l.id === "logo" ? { ...l, shapes: [] } : l)),
    };
    expect(resolved(emptied, 5).particles.length).toBeGreaterThan(50);
    expect(inside(emptied, 100, 100)).toBe(true);
  });
});
