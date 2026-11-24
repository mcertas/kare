import {
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createImageLayer,
  createPoint,
  createShape,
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

export const SCENES: readonly { id: string; name: string; build: () => KareDocument }[] = [
  { id: "shapes500", name: "500 shapes (fill + stroke)", build: () => shapesDocument(500) },
  { id: "shapes2000", name: "2000 shapes", build: () => shapesDocument(2000) },
  { id: "large", name: "1000 shapes: bones, actions, warp", build: largeDocument },
  { id: "brush", name: "100 pencil-brush strokes", build: () => brushDocument(100) },
  { id: "effects", name: "500 shapes, shadow + blur on layers", build: effectsDocument },
  { id: "images", name: "12 images bent by a warp", build: imagesDocument },
];
