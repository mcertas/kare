import { describe, expect, it } from "vitest";
import {
  brushStamps,
  createDocument,
  strokeBrush,
  createPoint,
  createShape,
  createVectorLayer,
  createWarpLayer,
  createWarpMesh,
  evaluate,
  onionSkin,
  type Animation,
  type Channel,
  type KareDocument,
  type Layer,
} from "../src";
import type { Vec2 } from "@kare/geometry";

// Çekirdekte DOM tipleri yok; Node'daki karşılıkları yeterli.
declare const performance: { now(): number };
declare const console: { info(message: string): void };

// Performans bütçesi (docs/performance.md): 500 şekil 60 FPS'te oynamalı. Bir karenin
// 16,7 ms'lik payından `evaluate`'e en fazla 4 ms ayrılır. Test makineleri yavaş ve
// değişken olduğundan test bütçenin iki katında başarısız olur; ölçülen değer yazdırılır.
const SHAPES = 500;
const LAYERS = 10;
const POINTS_PER_SHAPE = 8;
const FRAMES = 120;
const EVALUATE_BUDGET_MS = 4;

/** 10 katmana dağılmış 500 kapalı şekil; noktaların yarısı ve tüm katmanlar canlandırılmış. */
function benchmarkDocument(): KareDocument {
  const points: Record<string, Channel<Vec2>> = {};
  const layerChannels: Record<string, Animation["layers"][string]> = {};
  const layers: Layer[] = [];
  for (let l = 0; l < LAYERS; l++) {
    const shapes = Array.from({ length: SHAPES / LAYERS }, (_, s) => {
      const cx = (s % 10) * 180 + 60;
      const cy = Math.floor(s / 10) * 200 + 60 + l * 4;
      const ring = Array.from({ length: POINTS_PER_SHAPE }, (_, i) => {
        const angle = (i / POINTS_PER_SHAPE) * Math.PI * 2;
        return createPoint(cx + Math.cos(angle) * 40, cy + Math.sin(angle) * 40);
      });
      ring.forEach((point, i) => {
        if (i % 2 === 0) {
          points[point.id] = {
            keys: [
              { frame: 0, value: { x: point.x, y: point.y }, interpolation: "linear" },
              { frame: 60, value: { x: point.x + 20, y: point.y - 30 }, interpolation: "ease" },
              { frame: FRAMES - 1, value: { x: point.x, y: point.y }, interpolation: "linear" },
            ],
          };
        }
      });
      return createShape(ring, { fill: "#ffc83d" }, true);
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
          { frame: 119, value: 90, interpolation: "linear" },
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

describe("performans bütçesi", () => {
  it(`${SHAPES} şekil: evaluate kare başına ${EVALUATE_BUDGET_MS} ms altında`, () => {
    const doc = benchmarkDocument();
    // Isınma: JIT derlemesi ölçüme karışmasın.
    for (let f = 0; f < 20; f++) evaluate(doc, f);

    const times: number[] = [];
    for (let f = 0; f < FRAMES; f++) {
      const start = performance.now();
      const scene = evaluate(doc, f);
      times.push(performance.now() - start);
      expect(scene.layers).toHaveLength(LAYERS);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? 0;
    const p95 = times[Math.floor(times.length * 0.95)] ?? 0;
    console.info(
      `evaluate ${SHAPES} şekil: medyan ${median.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms`,
    );
    expect(median).toBeLessThan(EVALUATE_BUDGET_MS * 2);
  });
});

describe("onion skin performansı", () => {
  it(`${SHAPES} şekil, ±3 kare: komşu karelerin hazırlanması kare bütçesi içinde`, () => {
    const doc = benchmarkDocument();
    const layerId = doc.layers[0]?.id ?? "";
    for (let f = 0; f < 5; f++) onionSkin(doc, 60, layerId, 3);
    const times: number[] = [];
    for (let f = 10; f < 40; f++) {
      const start = performance.now();
      onionSkin(doc, f, layerId, 3);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? 0;
    console.info(`onion skin ±3: medyan ${median.toFixed(2)} ms`);
    // 6 komşu kare; her biri evaluate bütçesinde. Test makinesi payı: iki kat.
    expect(median).toBeLessThan(6 * EVALUATE_BUDGET_MS * 2);
  });
});

// Fırçalı çizgi (docs/performance.md): canlandırılan şeklin damgaları her karede yeniden
// hesaplanır. 100 şekil × ~250 birim çevre, 6 kalınlık, kalem fırçası ≈ 35 bin damga.
const BRUSHED_SHAPES = 100;
const STAMP_BUDGET_MS = 4;

describe("fırça damgası performansı", () => {
  it(`${BRUSHED_SHAPES} fırçalı şeklin damgaları kare başına ${STAMP_BUDGET_MS} ms altında`, () => {
    const brush = strokeBrush("builtin:pencil");
    if (!brush) throw new Error("fırça yok");
    const shapes = benchmarkDocument().layers.flatMap((l) => (l.type === "vector" ? l.shapes : []));
    const sample = shapes.slice(0, BRUSHED_SHAPES);
    const run = () => {
      let count = 0;
      for (const shape of sample) {
        count += brushStamps(shape.contours, 6, brush.settings, shape.id).length;
      }
      return count;
    };
    for (let i = 0; i < 5; i++) run();
    const times: number[] = [];
    let stamps = 0;
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      stamps = run();
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? 0;
    console.info(`fırça ${BRUSHED_SHAPES} şekil, ${stamps} damga: medyan ${median.toFixed(2)} ms`);
    expect(median).toBeLessThan(STAMP_BUDGET_MS * 2);
  });
});

// Warp (docs/performance.md): 500 şeklin tamamı 8×8 hücreli, canlanan bir ızgaranın içinde.
const WARP_BUDGET_MS = 8;

describe("warp performansı", () => {
  it(`${SHAPES} şekil bir warp içinde: evaluate kare başına ${WARP_BUDGET_MS} ms altında`, () => {
    const base = benchmarkDocument();
    const mesh = createWarpMesh({ x: 0, y: 0, width: 1920, height: 1200 }, 8, 8);
    const points: Record<string, Channel<Vec2>> = { ...base.animation.points };
    for (const [k, p] of mesh.points.entries()) {
      if (k % 3 !== 0) continue;
      points[p.id] = {
        keys: [
          { frame: 0, value: { x: p.x, y: p.y }, interpolation: "ease" },
          { frame: FRAMES - 1, value: { x: p.x + 40, y: p.y - 20 }, interpolation: "linear" },
        ],
      };
    }
    const doc: KareDocument = {
      ...base,
      layers: [createWarpLayer("Warp", mesh, base.layers)],
      animation: { ...base.animation, points },
    };
    for (let f = 0; f < 20; f++) evaluate(doc, f);
    const times: number[] = [];
    for (let f = 0; f < FRAMES; f++) {
      const start = performance.now();
      evaluate(doc, f);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? 0;
    console.info(`warp ${SHAPES} şekil: medyan ${median.toFixed(2)} ms`);
    expect(median).toBeLessThan(WARP_BUDGET_MS * 2);
  });
});
