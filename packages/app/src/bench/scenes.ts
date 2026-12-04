import {
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createImageLayer,
  createParticleLayer,
  createTextLayer,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  createWarpLayer,
  createWarpMesh,
  EMPTY_ANIMATION,
  strokeBrush,
  type Animation,
  type BoneLayer,
  type Channel,
  type KareDocument,
  type Layer,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";

// Çizim ölçümü için sahneler (bench.html). İlk ikisi core/test/performance.test.ts'teki
// sahnelerle aynı kurulur; ötekiler çizicinin ağır işlerini (fırça, efekt, bükülen resim) dener.

export const FRAMES = 120;
const LAYERS = 10;
const POINTS_PER_SHAPE = 8;

/**
 * Uzun kare kare iş (v2.24 ölçümü): bir switch katmanında 240 çizim, her birinde 30 kalem
 * çizgisi (10 otomatik noktalı açık eğri, 4 birim kalınlık); her kare başka bir çizim. Kalemin
 * gerçek çıktısına benzesin diye çizgiler hafifçe dalgalı ve çizimden çizime kayar.
 */
export function fbfDocument(): KareDocument {
  const DRAWINGS = 240;
  const STROKES = 30;
  const children: Layer[] = [];
  for (let d = 0; d < DRAWINGS; d++) {
    const shapes = [];
    for (let k = 0; k < STROKES; k++) {
      const x0 = 300 + ((k * 97) % 1300) + d * 1.5;
      const y0 = 150 + ((k * 61) % 750);
      const points = Array.from({ length: 10 }, (_, i) => ({
        ...createPoint(x0 + i * 22, y0 + Math.sin((i + d * 0.3 + k) * 0.9) * 18),
        mode: "auto" as const,
      }));
      shapes.push(createShape(points, { fill: null, stroke: "#222222", strokeWidth: 4 }));
    }
    children.push({ ...createVectorLayer(`Frame ${d}`), id: `d${d}`, shapes });
  }
  const sw = { ...createSwitchLayer("Walk", children), id: "walk" };
  const keys = children.map((c, f) => ({ frame: f, value: c.id, interpolation: "step" }));
  return {
    ...createDocument({ width: 1920, height: 1080, duration: DRAWINGS }),
    layers: [sw],
    animation: { ...EMPTY_ANIMATION, switches: { walk: { keys } } },
  };
}

/** Belgenin en altına sayfayı kaplayan opak bir arka plan katmanı ekler. */
function withBackground(doc: KareDocument): KareDocument {
  const { width, height } = doc.meta;
  const rect = [
    createPoint(0, 0),
    createPoint(width, 0),
    createPoint(width, height),
    createPoint(0, height),
  ];
  const background = {
    ...createVectorLayer("Background"),
    id: "bg",
    shapes: [createShape(rect, { fill: "#f4ead5", stroke: null }, true)],
  };
  return { ...doc, layers: [background, ...doc.layers] };
}

/** 10 katmana dağılmış `count` kapalı şekil; noktaların yarısı ve tüm katmanlar canlı. */
export function shapesDocument(count = 500): KareDocument {
  const points: Record<string, Channel<Vec2>> = {};
  const layerChannels: Record<string, Animation["layers"][string]> = {};
  const layers: Layer[] = [];
  for (let l = 0; l < LAYERS; l++) {
    const shapes = Array.from({ length: count / LAYERS }, (_, s) => {
      const cx = (s % 10) * 180 + 60;
      const cy = Math.floor(s / 10) * 200 + 60 + l * 4;
      const ring = Array.from({ length: POINTS_PER_SHAPE }, (_, i) => {
        const angle = (i / POINTS_PER_SHAPE) * Math.PI * 2;
        return createPoint(cx + Math.cos(angle) * 40, cy + Math.sin(angle) * 40);
      });
      ring.forEach((point, i) => {
        if (i % 2 !== 0) return;
        points[point.id] = {
          keys: [
            { frame: 0, value: { x: point.x, y: point.y }, interpolation: "linear" },
            { frame: 60, value: { x: point.x + 20, y: point.y - 30 }, interpolation: "ease" },
            { frame: FRAMES - 1, value: { x: point.x, y: point.y }, interpolation: "linear" },
          ],
        };
      });
      const hue = Math.round((l / LAYERS) * 255)
        .toString(16)
        .padStart(2, "0");
      return createShape(ring, { fill: `#ff${hue}3d`, stroke: "#333333", strokeWidth: 3 }, true);
    });
    const layer = { ...createVectorLayer(`Layer ${l + 1}`), shapes };
    layerChannels[layer.id] = {
      y: {
        keys: [
          { frame: 0, value: 0, interpolation: "ease" },
          { frame: 30, value: 200, interpolation: "ease" },
          { frame: 60, value: 0, interpolation: "linear" },
        ],
      },
      rotation: {
        keys: [
          { frame: 0, value: 0, interpolation: "linear" },
          { frame: FRAMES - 1, value: 20, interpolation: "linear" },
        ],
      },
    };
    layers.push(layer);
  }
  return {
    ...createDocument(),
    layers,
    animation: { layers: layerChannels, points, switches: {}, bones: {} },
  };
}

/** 1000 şekil: yarısı 13 kemikli iskelette (esnek/katı, 3 aksiyon), yarısı canlı warp'ta. */
export function largeDocument(): KareDocument {
  const first = shapesDocument();
  const second = shapesDocument();
  const bones = Array.from({ length: 12 }, (_, i) =>
    createBone(
      {
        name: `Bone ${i}`,
        parentId: i === 0 ? null : `bone${i - 1}`,
        x: i === 0 ? 100 : 150,
        y: i === 0 ? 400 : 0,
        length: 150,
      },
      `bone${i}`,
    ),
  );
  const dial = createBone({ name: "Dial", x: 50, y: 1000, length: 60 }, "dial");
  const rigLayers = first.layers;
  const rig: BoneLayer = {
    ...createBoneLayer("Rig", rigLayers),
    bones: [...bones, dial],
    flexiBindings: Object.fromEntries(rigLayers.slice(0, 7).map((l) => [l.id, null])),
    layerBindings: Object.fromEntries(rigLayers.slice(7).map((l, i) => [l.id, `bone${i * 3}`])),
  };
  const mesh = createWarpMesh({ x: 0, y: 0, width: 1920, height: 1200 }, 6, 6);
  const meshKeys: Record<string, Channel<Vec2>> = {};
  for (const [k, p] of mesh.points.entries()) {
    if (k % 2 !== 0) continue;
    meshKeys[p.id] = {
      keys: [
        { frame: 0, value: { x: p.x, y: p.y }, interpolation: "ease" },
        { frame: FRAMES - 1, value: { x: p.x + 30, y: p.y + 10 }, interpolation: "linear" },
      ],
    };
  }
  const angle = (to: number): Animation["bones"][string] => ({
    angle: {
      keys: [
        { frame: 0, value: 0, interpolation: "ease" },
        { frame: FRAMES - 1, value: to, interpolation: "linear" },
      ],
    },
  });
  const boneChannels = Object.fromEntries(bones.map((b, i) => [b.id, angle(i % 2 ? 20 : -20)]));
  const actions = [0, 1, 2].map((i) => ({
    ...createAction(`Action ${i}`, { boneId: "dial", from: 0, to: 90 }, 10),
    animation: { ...EMPTY_ANIMATION, bones: { [`bone${i * 4 + 1}`]: angle(40) } },
  }));
  return {
    ...first,
    layers: [rig, createWarpLayer("Warp", mesh, second.layers)],
    animation: {
      layers: { ...first.animation.layers, ...second.animation.layers },
      points: { ...first.animation.points, ...second.animation.points, ...meshKeys },
      switches: {},
      bones: { ...boneChannels, dial: angle(90) },
    },
    actions,
  };
}

/** 500 şeklin ilk `count` tanesi kalem fırçasıyla (canlı: damgalar her karede yeniden). */
export function brushDocument(count = 100): KareDocument {
  const doc = shapesDocument();
  const brush = strokeBrush("builtin:pencil");
  let left = count;
  const layers = doc.layers.map((layer) => {
    if (layer.type !== "vector") return layer;
    const shapes = layer.shapes.map((shape) => {
      if (left <= 0) return shape;
      left -= 1;
      return {
        ...shape,
        style: { ...shape.style, strokeWidth: 6, ...(brush ? { brush } : {}) },
      };
    });
    return { ...layer, shapes };
  });
  return { ...doc, layers };
}

/** 500 şekil; her katmanda gölge, yarısında bulanıklık ve saydamlık (ayrı çizim yüzeyleri). */
export function effectsDocument(): KareDocument {
  const doc = shapesDocument();
  const layers = doc.layers.map((layer, i) => ({
    ...layer,
    opacity: 0.85,
    effects: {
      shadow: { x: 8, y: 8, blur: 12, color: "#000000", opacity: 0.4 },
      ...(i % 2 === 0 ? { blur: 3 } : {}),
    },
  }));
  return { ...doc, layers };
}

/** Renk efektleri (v2.24, WebGPU): her katmanda başka bir efekt (ton, doygunluk, …, ışıma). */
export function colorEffectsDocument(): KareDocument {
  const doc = shapesDocument(200);
  const looks = [
    { hue: 120 },
    { saturation: 0.2 },
    { brightness: 1.5 },
    { tint: { color: "#ff3355", amount: 0.6 } },
    { glow: { color: "#ffcc00", blur: 24, opacity: 0.8 } },
    { hue: -60, saturation: 1.8, blur: 2 },
    { brightness: 0.5, glow: { color: "#33aaff", blur: 10, opacity: 0.5 } },
  ];
  const layers = doc.layers.map((layer, i) => ({
    ...layer,
    ...(i === 7 ? { blend: "multiply" as const } : {}),
    effects: looks[i % looks.length] ?? {},
  }));
  return { ...doc, layers };
}

/** Parçacıklar (v2.24, WebGPU): altı hazır ayar ve dönen kareler bir arada. */
export function particlesDocument(): KareDocument {
  const doc = createDocument({ width: 1920, height: 1080, fps: 24 });
  const meta = doc.meta;
  const presets = ["rain", "snow", "dust", "sparks", "fire", "smoke"] as const;
  const layers: Layer[] = presets.map((preset, i) => ({
    ...createParticleLayer(preset, preset, meta),
    id: `p${i}`,
  }));
  const confetti = createParticleLayer("Confetti", "dust", meta);
  layers.push({
    ...confetti,
    id: "confetti",
    particles: {
      ...confetti.particles,
      shape: "square",
      size: 14,
      sizeEnd: 14,
      color: "#e8458b",
      colorEnd: "#3fa7f5",
      rate: 60,
    },
  });
  // Çizim parçacık (v2.25): gizli bir yaprak katmanı, dönen yapraklar olarak.
  const leaf = {
    ...createVectorLayer("Leaf"),
    id: "leaf",
    visible: false,
    shapes: [
      createShape(
        [
          { ...createPoint(0, 20), mode: "smooth" as const },
          { ...createPoint(30, 0), mode: "smooth" as const },
          { ...createPoint(60, 20), mode: "smooth" as const },
          { ...createPoint(30, 40), mode: "smooth" as const },
        ],
        { fill: "#7cb342", stroke: "#33691e", strokeWidth: 3 },
        true,
      ),
    ],
  };
  const leaves = createParticleLayer("Leaves", "snow", meta);
  layers.push(leaf, {
    ...leaves,
    id: "leaves",
    particles: {
      ...leaves.particles,
      size: 36,
      sizeEnd: 36,
      rate: 12,
      shape: "square",
      sprite: { layerId: "leaf", align: "spin" },
    },
  });
  return { ...doc, meta: { ...meta, duration: FRAMES }, layers };
}

/** Desenli bir resim (veri adresi); bükülen resim sahnesi için. */
function patternImage(size: number, seed: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = `hsl(${(x * 40 + y * 25 + seed * 30) % 360} 70% 55%)`;
      ctx.fillRect((x * size) / 8, (y * size) / 8, size / 8, size / 8);
    }
  }
  return canvas.toDataURL("image/png");
}

/** 12 resim (512 px) canlı bir 8×8 warp ızgarasının içinde: her karede üçgenlerle bükülür. */
export function imagesDocument(): KareDocument {
  const images = Array.from({ length: 12 }, (_, i) => {
    const layer = createImageLayer(`Image ${i + 1}`, patternImage(512, i), 512, 512);
    return {
      ...layer,
      transform: { ...layer.transform, x: (i % 4) * 460 + 20, y: Math.floor(i / 4) * 330 + 20 },
    };
  });
  const mesh = createWarpMesh({ x: 0, y: 0, width: 1920, height: 1200 }, 8, 8);
  const points: Record<string, Channel<Vec2>> = {};
  for (const [k, p] of mesh.points.entries()) {
    if (k % 3 !== 0) continue;
    points[p.id] = {
      keys: [
        { frame: 0, value: { x: p.x, y: p.y }, interpolation: "ease" },
        { frame: FRAMES - 1, value: { x: p.x + 40, y: p.y - 20 }, interpolation: "linear" },
      ],
    };
  }
  const base = createDocument();
  return {
    ...base,
    layers: [createWarpLayer("Warp", mesh, images)],
    animation: { ...base.animation, points },
  };
}

/** Renkli, örtüşen daireler: `n` tane, `(cx, cy)` çevresinde. */
function circles(n: number, cx: number, cy: number, r: number, colors: readonly string[]) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * r * 0.8;
    const y = cy + Math.sin(a) * r * 0.8;
    const ring = Array.from({ length: 8 }, (_, k) => {
      const t = (k / 8) * Math.PI * 2;
      return createPoint(x + Math.cos(t) * r, y + Math.sin(t) * r);
    }).map((p) => ({ ...p, mode: "auto" as const }));
    return createShape(ring, { fill: colors[i % colors.length] ?? "#888888", stroke: null }, true);
  });
}

const PALETTE = ["#ff5a5a", "#3dc8ff", "#ffd23d", "#7a5cff", "#3dff8a"];

/** Karışım modları ve yarı saydam gruplar (2. bölüm: ayrı çizilip birleştirilen katmanlar). */
export function blendDocument(): KareDocument {
  const base = createDocument();
  const backdrop = {
    ...createVectorLayer("Backdrop"),
    shapes: [
      createShape(
        [createPoint(0, 0), createPoint(1920, 0), createPoint(1920, 1080), createPoint(0, 1080)],
        {
          fill: "#808080",
          fillGradient: {
            type: "linear",
            from: { x: 0, y: 0 },
            to: { x: 1920, y: 0 },
            stops: [
              { offset: 0, color: "#202040" },
              { offset: 1, color: "#f0e0a0" },
            ],
          },
          stroke: null,
        },
        true,
      ),
    ],
  };
  const modes = ["multiply", "screen", "overlay", "darken", "lighten", "add"] as const;
  const blended = modes.map((blend, i) => ({
    ...createVectorLayer(blend),
    blend,
    shapes: circles(3, 200 + i * 300, 300, 90, PALETTE),
  }));
  const group = {
    ...createGroupLayer("Faded group", [
      { ...createVectorLayer("A"), shapes: circles(5, 500, 780, 140, PALETTE) },
    ]),
    opacity: 0.5,
  };
  const nested = {
    ...createGroupLayer("Faded inside faded", [
      {
        ...createGroupLayer("Inner", [
          { ...createVectorLayer("B"), shapes: circles(5, 1300, 780, 140, PALETTE) },
        ]),
        opacity: 0.6,
      },
    ]),
    opacity: 0.7,
    blend: "multiply" as const,
  };
  return { ...base, layers: [backdrop, ...blended, group, nested] };
}

/** Grup maskesi (gösterilen ve gizli) ve yama katmanı. */
export function maskDocument(): KareDocument {
  const base = createDocument();
  const maskShape = (cx: number) => ({
    ...createVectorLayer("Mask"),
    shapes: circles(1, cx, 400, 220, ["#000000"]),
  });
  const masked = (cx: number, show: boolean) => ({
    ...createGroupLayer(show ? "Shown mask" : "Hidden mask", [
      maskShape(cx),
      { ...createVectorLayer("Content"), shapes: circles(6, cx + 120, 330, 130, PALETTE) },
    ]),
    mask: { show },
  });
  const under = { ...createVectorLayer("Under"), shapes: circles(4, 960, 850, 160, PALETTE) };
  const strokes = {
    ...createVectorLayer("Lines"),
    shapes: circles(4, 960, 850, 160, PALETTE).map((s) => ({
      ...s,
      style: { ...s.style, fill: null, stroke: "#101010", strokeWidth: 14 },
    })),
  };
  const patch = {
    ...createVectorLayer("Patch"),
    patch: true,
    shapes: circles(1, 960, 850, 120, ["#000000"]),
  };
  return { ...base, layers: [masked(480, false), masked(1440, true), under, strokes, patch] };
}

/** Metin katmanları (hizalama, kalın/italik, yarım açılmış daktilo) ve dönen metin. */
export function textDocument(): KareDocument {
  const base = createDocument();
  const make = (
    content: string,
    x: number,
    y: number,
    style: Parameters<typeof createTextLayer>[3],
  ) => createTextLayer(content.slice(0, 12), content, { x, y }, style);
  const layers = [
    make("Left aligned\nsecond line", 100, 100, { size: 64, color: "#204080" }),
    make("Centered bold", 960, 320, { size: 96, align: "center", bold: true, color: "#802020" }),
    make("Right italic", 1820, 520, { size: 72, align: "right", italic: true, color: "#206040" }),
  ];
  const turning = {
    ...make("Turning text", 960, 800, { size: 80, align: "center" }),
    id: "turning",
  };
  const typed = { ...make("Typewriter reveal at frame 30", 100, 950, { size: 56 }), id: "typed" };
  return {
    ...base,
    layers: [...layers, turning, typed],
    animation: {
      ...base.animation,
      layers: {
        turning: {
          rotation: {
            keys: [
              { frame: 0, value: 0, interpolation: "linear" },
              { frame: FRAMES - 1, value: 30, interpolation: "linear" },
            ],
          },
        },
        typed: {
          reveal: {
            keys: [
              { frame: 0, value: 0, interpolation: "linear" },
              { frame: 60, value: 1, interpolation: "linear" },
            ],
          },
        },
      } as Animation["layers"],
    },
  };
}

/** Hareket bulanıklığı: hızla kayan katmanlar, iz 4 kare. */
export function motionDocument(): KareDocument {
  const doc = shapesDocument(200);
  const layers = doc.layers.map((layer) => ({ ...layer, effects: { motionBlur: 4 } }));
  const channels = Object.fromEntries(
    doc.layers.map((l, i) => [
      l.id,
      {
        ...doc.animation.layers[l.id],
        x: {
          keys: [
            { frame: 0, value: 0, interpolation: "linear" as const },
            { frame: FRAMES - 1, value: 600 + i * 20, interpolation: "linear" as const },
          ],
        },
      },
    ]),
  );
  return { ...doc, layers, animation: { ...doc.animation, layers: channels } };
}

export const SCENES: readonly {
  id: string;
  name: string;
  build: () => KareDocument;
  /** Karşılaştırmada onion skin hayaletleriyle çizilir. */
  ghosts?: boolean;
  /** Soğan kabuğunun etkin katmanı; yoksa en alttaki katman. */
  active?: string;
}[] = [
  { id: "shapes500", name: "500 shapes (fill + stroke)", build: () => shapesDocument(500) },
  { id: "shapes2000", name: "2000 shapes", build: () => shapesDocument(2000) },
  { id: "large", name: "1000 shapes: bones, actions, warp", build: largeDocument },
  { id: "brush", name: "100 pencil-brush strokes", build: () => brushDocument(100) },
  { id: "effects", name: "500 shapes, shadow + blur on layers", build: effectsDocument },
  { id: "images", name: "12 images bent by a warp", build: imagesDocument },
  { id: "blend", name: "Blend modes and faded groups", build: blendDocument },
  { id: "mask", name: "Group masks and a patch layer", build: maskDocument },
  { id: "text", name: "Text layers", build: textDocument },
  { id: "motion", name: "200 shapes with motion blur", build: motionDocument },
  { id: "colorFx", name: "Color effects and glow", build: colorEffectsDocument },
  { id: "particles", name: "Particles: all presets", build: particlesDocument },
  { id: "fbf", name: "Frame by frame: 240 drawings × 30 strokes", build: fbfDocument },
  {
    id: "fbfOnion",
    name: "Frame by frame with onion skin ±3",
    build: fbfDocument,
    ghosts: true,
  },
  {
    // Soğan kabuğu opak bir arka planın üstünde (v2.23 düzeltmesi): hayaletler etkin katmanın
    // altına, arka planın üstüne çizilmeli; iki çizici aynı sonucu vermeli.
    id: "fbfOnionBg",
    name: "Onion skin over an opaque background",
    build: () => withBackground(fbfDocument()),
    ghosts: true,
    active: "walk",
  },
  {
    id: "onion",
    name: "500 shapes with onion skin ±3",
    build: () => shapesDocument(500),
    ghosts: true,
  },
];
