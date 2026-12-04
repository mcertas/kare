import { evaluate, onionRootId, onionSkin, type KareDocument } from "@kare/core";
import {
  createCanvas2DRenderer,
  createViewport,
  createWebGPURenderer,
  fitRect,
  type Renderer,
  type SceneGhost,
  type Viewport,
  type WebGPURenderer,
} from "@kare/render";
import { FRAMES, SCENES } from "./scenes";

// Çizim ölçümü (bench.html, yalnızca geliştirme): her sahnede kare süresini hesaplama
// (`evaluate`) ve çizim (`renderer.render`) olarak ayırır. Ölçümler:
//  1. Döngü: requestAnimationFrame ile 240 kare; JS süreleri ve kareler arası süre (gerçek FPS,
//     ekran kartının işi de bu aralığa yansır).
//  2. Boşaltmalı: çizimden sonra ekran kartının bitirmesi beklenir (Canvas2D: 1 piksel okunur;
//     WebGPU: onSubmittedWorkDone). Canvas2D'de ayrı tuvalde yapılır ki birinci ölçümün tuvali
//     CPU'ya taşınmasın. Okuma kendi başına ~15 ms tutabilir; karşılaştırma için kullanın.
//  3. Boş döngü: ekranın kendi kare aralığı.
// Karşılaştırma (?compare=1): her sahnenin 30. karesi iki çiziciyle çizilir, piksel farkı ölçülür.
// Kullanım: /bench.html?run=1&backend=canvas2d|webgpu&scenes=shapes500,brush

interface Stats {
  median: number;
  p95: number;
  max: number;
}

export interface SceneResult {
  id: string;
  name: string;
  backend: string;
  evaluate: Stats;
  render: Stats;
  /** Kareler arası süre (ms); ekranın aralığına yakınsa kare kaçmıyor. */
  interval: Stats;
  fps: number;
  /** Çizim + ekran kartının bitirmesi (boşaltmalı ölçüm). */
  renderFlushed: Stats;
}

export interface CompareResult {
  id: string;
  name: string;
  /** Kanal başına ortalama mutlak fark (0–255). */
  meanDiff: number;
  /** Herhangi bir kanalı 32'den çok farklı piksellerin oranı (%). */
  differentPercent: number;
  /**
   * Bunlardan kenarda olmayanların oranı (%): iki görüntüde de dört komşusuyla 32'den az farklı
   * pikseller. Kenar yumuşatmasındaki fark (WebGPU 4 örnekli MSAA, Canvas2D kesin kaplama)
   * yalnızca kenarlarda olur; düz alandaki fark eksik ya da yanlış renkli bir şekil demektir.
   */
  flatPercent: number;
  /** WebGPU'nun bu sahneyi çizememe nedeni. */
  unsupported: string | null;
}

export interface BenchReport {
  userAgent: string;
  devicePixelRatio: number;
  canvas: { width: number; height: number };
  displayInterval: number;
  results: SceneResult[];
  compare: CompareResult[];
}

declare global {
  interface Window {
    __bench?: BenchReport;
    __benchError?: string;
  }
}

const WIDTH = 1400;
const HEIGHT = 788;
const LOOP_FRAMES = 240;
const FLUSH_FRAMES = 40;

const stats = (values: readonly number[]): Stats => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
  return { median: at(0.5), p95: at(0.95), max: sorted.at(-1) ?? 0 };
};

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

function makeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${WIDTH}px`;
  canvas.style.height = `${HEIGHT}px`;
  canvas.width = Math.round(WIDTH * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
  return canvas;
}

const viewportFor = (doc: KareDocument): Viewport =>
  fitRect(
    createViewport(WIDTH, HEIGHT, window.devicePixelRatio || 1),
    { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height },
    0,
  );

interface Drawer {
  renderer: Renderer;
  draw(scene: ReturnType<typeof evaluate>, ghosts?: readonly SceneGhost[]): void;
  /** Ekran kartının işi bitene kadar bekler. */
  finish(): Promise<void>;
  gpu: WebGPURenderer | null;
}

async function makeDrawer(
  canvas: HTMLCanvasElement,
  doc: KareDocument,
  backend: string,
): Promise<Drawer> {
  const viewport = viewportFor(doc);
  if (backend === "webgpu") {
    const gpu = await createWebGPURenderer(canvas, { mode: "output" });
    if (!gpu) throw new Error("WebGPU isn't available in this browser");
    // Katmansız sahne: prepare yalnızca ekran kartının işinin bitmesini bekler.
    const empty = { ...evaluate(doc, 0), layers: [] };
    return {
      renderer: gpu,
      gpu,
      draw: (scene, ghosts) => gpu.render(scene, viewport, undefined, ghosts),
      finish: () => gpu.prepare(empty),
    };
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  const renderer = createCanvas2DRenderer(ctx, { mode: "output" });
  return {
    renderer,
    gpu: null,
    draw: (scene, ghosts) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      renderer.render(scene, viewport, undefined, ghosts);
    },
    finish: async () => {
      ctx.getImageData(0, 0, 1, 1);
    },
  };
}

/** Uygulamadaki gibi ±3 karelik onion skin hayaletleri (ilk katman etkin). */
function ghostsFor(
  doc: KareDocument,
  frame: number,
  on: boolean,
  active: string | undefined,
): SceneGhost[] {
  const layerId = active ?? doc.layers[0]?.id;
  if (!on || !layerId) return [];
  // Uygulamadaki gibi hayaletler etkin katmanın (kökünün) altına çizilir (v2.23).
  const under = onionRootId(doc, layerId) ?? undefined;
  return onionSkin(doc, frame, layerId, 3).map((g) => ({
    scene: g.scene,
    color: g.offset < 0 ? "#ff4d6a" : "#3ddc84",
    opacity: 0.35 * (1 - (Math.abs(g.offset) - 1) / 4),
    ...(under ? { under } : {}),
  }));
}

async function displayInterval(): Promise<number> {
  const times: number[] = [];
  let last = await nextFrame();
  for (let i = 0; i < 60; i++) {
    const now = await nextFrame();
    times.push(now - last);
    last = now;
  }
  return stats(times).median;
}

async function runScene(
  scene: { id: string; name: string; ghosts?: boolean; active?: string },
  doc: KareDocument,
  backend: string,
  host: HTMLElement,
): Promise<SceneResult> {
  const canvas = makeCanvas();
  host.replaceChildren(canvas);
  const d = await makeDrawer(canvas, doc, backend);
  // Resimler ve fırça görüntüleri önce yüklensin; ısınma (JIT, önbellekler).
  await d.renderer.prepare(evaluate(doc, 0));
  for (let f = 0; f < 20; f++) {
    d.draw(evaluate(doc, f % FRAMES));
    await nextFrame();
  }

  const ev: number[] = [];
  const re: number[] = [];
  const gaps: number[] = [];
  let last = await nextFrame();
  for (let f = 0; f < LOOP_FRAMES; f++) {
    const t0 = performance.now();
    const resolved = evaluate(doc, f % FRAMES);
    const ghosts = ghostsFor(doc, f % FRAMES, !!scene.ghosts, scene.active);
    const t1 = performance.now();
    d.draw(resolved, ghosts);
    const t2 = performance.now();
    ev.push(t1 - t0);
    re.push(t2 - t1);
    const now = await nextFrame();
    gaps.push(now - last);
    last = now;
  }
  const total = gaps.reduce((a, b) => a + b, 0);

  // Boşaltmalı ölçüm (Canvas2D'de ayrı tuvalde).
  let flushDrawer = d;
  let flushCanvas: HTMLCanvasElement | null = null;
  if (backend !== "webgpu") {
    flushCanvas = makeCanvas();
    host.append(flushCanvas);
    flushDrawer = await makeDrawer(flushCanvas, doc, backend);
    await flushDrawer.renderer.prepare(evaluate(doc, 0));
  }
  flushDrawer.draw(evaluate(doc, 0));
  await flushDrawer.finish();
  const flushed: number[] = [];
  for (let f = 0; f < FLUSH_FRAMES; f++) {
    const resolved = evaluate(doc, (f * 3) % FRAMES);
    const t1 = performance.now();
    flushDrawer.draw(resolved);
    await flushDrawer.finish();
    flushed.push(performance.now() - t1);
    await nextFrame();
  }
  flushCanvas?.remove();
  d.gpu?.destroy();
  if (flushDrawer !== d) flushDrawer.gpu?.destroy();

  return {
    id: scene.id,
    name: scene.name,
    backend,
    evaluate: stats(ev),
    render: stats(re),
    interval: stats(gaps),
    fps: (gaps.length / total) * 1000,
    renderFlushed: stats(flushed),
  };
}

/** Tuvalin piksellerini (WebGPU tuvali dahil) okur. */
function pixels(canvas: HTMLCanvasElement): Uint8ClampedArray {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d context");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, copy.width, copy.height);
  ctx.drawImage(canvas, 0, 0);
  return ctx.getImageData(0, 0, copy.width, copy.height).data;
}

async function compareScene(
  scene: { id: string; name: string; ghosts?: boolean; active?: string },
  doc: KareDocument,
  host: HTMLElement,
): Promise<CompareResult> {
  const a = makeCanvas();
  const b = makeCanvas();
  host.replaceChildren(a, b);
  const cpu = await makeDrawer(a, doc, "canvas2d");
  const gpu = await makeDrawer(b, doc, "webgpu");
  const resolved = evaluate(doc, 30);
  await cpu.renderer.prepare(resolved);
  await gpu.renderer.prepare(resolved);
  const ghosts = ghostsFor(doc, 30, !!scene.ghosts, scene.active);
  cpu.draw(resolved, ghosts);
  gpu.draw(resolved, ghosts);
  const pa = pixels(a);
  const pb = pixels(b);
  let sum = 0;
  let different = 0;
  let flat = 0;
  const w = a.width;
  const h = a.height;
  /** İki pikselin (aynı ya da farklı görüntüde) en büyük kanal farkı. */
  const gap = (p: Uint8ClampedArray, q: Uint8ClampedArray, i: number, j: number) =>
    Math.max(
      Math.abs((p[i] ?? 0) - (q[j] ?? 0)),
      Math.abs((p[i + 1] ?? 0) - (q[j + 1] ?? 0)),
      Math.abs((p[i + 2] ?? 0) - (q[j + 2] ?? 0)),
    );
  for (let i = 0; i < pa.length; i += 4) {
    let worst = 0;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs((pa[i + k] ?? 0) - (pb[i + k] ?? 0));
      sum += d;
      if (d > worst) worst = d;
    }
    if (worst <= 32) continue;
    different++;
    const x = (i / 4) % w;
    const y = Math.floor(i / 4 / w);
    let edge = 0;
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
      const j = i + (dy * w + dx) * 4;
      edge = Math.max(edge, gap(pa, pa, i, j), gap(pb, pb, i, j));
    }
    if (edge <= 32) flat++;
  }
  const unsupported = gpu.gpu?.unsupported(resolved, ghosts) ?? null;
  // ?keep=1: tuvaller ekranda kalsın (gözle karşılaştırma).
  if (new URLSearchParams(location.search).get("keep") !== "1") gpu.gpu?.destroy();
  return {
    id: scene.id,
    name: scene.name,
    meanDiff: sum / ((pa.length / 4) * 3),
    differentPercent: (different / (pa.length / 4)) * 100,
    flatPercent: (flat / (pa.length / 4)) * 100,
    unsupported,
  };
}

const ms = (s: Stats) => `${s.median.toFixed(1)} / ${s.p95.toFixed(1)}`;

function table(report: BenchReport): string {
  const rows = report.results
    .map(
      (r) =>
        `<tr><td>${r.name}</td><td>${r.backend}</td><td>${ms(r.evaluate)}</td><td>${ms(r.render)}</td><td>${ms(r.renderFlushed)}</td><td>${ms(r.interval)}</td><td>${r.fps.toFixed(0)}</td></tr>`,
    )
    .join("");
  const diffs = report.compare
    .map(
      (c) =>
        `<tr><td>${c.name}</td><td>${c.meanDiff.toFixed(2)}</td><td>${c.differentPercent.toFixed(3)}</td><td>${c.flatPercent.toFixed(4)}</td><td>${c.unsupported ?? ""}</td></tr>`,
    )
    .join("");
  return `<p>${report.userAgent}<br>DPR ${report.devicePixelRatio}, canvas ${report.canvas.width}×${report.canvas.height}, display interval ${report.displayInterval.toFixed(1)} ms</p>
<table><thead><tr><th>Scene</th><th>Backend</th><th>evaluate ms (median / p95)</th><th>render ms</th><th>render + GPU ms</th><th>frame interval ms</th><th>FPS</th></tr></thead><tbody>${rows}</tbody></table>
${diffs ? `<table><thead><tr><th>Scene</th><th>mean diff</th><th>% pixels differ</th><th>% off edges</th><th>WebGPU can't draw</th></tr></thead><tbody>${diffs}</tbody></table>` : ""}`;
}

async function run() {
  const status = document.querySelector<HTMLElement>("#status");
  const host = document.querySelector<HTMLElement>("#stage");
  const out = document.querySelector<HTMLElement>("#results");
  if (!status || !host || !out) return;
  const params = new URLSearchParams(location.search);
  const wanted = params.get("scenes")?.split(",");
  const backends = (params.get("backend") ?? "canvas2d").split(",");
  const scenes = SCENES.filter((s) => !wanted || wanted.includes(s.id));
  const dpr = window.devicePixelRatio || 1;
  const report: BenchReport = {
    userAgent: navigator.userAgent,
    devicePixelRatio: dpr,
    canvas: { width: Math.round(WIDTH * dpr), height: Math.round(HEIGHT * dpr) },
    displayInterval: await displayInterval(),
    results: [],
    compare: [],
  };
  for (const scene of scenes) {
    const doc = scene.build();
    if (params.get("compare") === "1") {
      status.textContent = `Comparing: ${scene.name}…`;
      report.compare.push(await compareScene(scene, doc, host));
      out.innerHTML = table(report);
    }
    if (params.get("timing") === "0") continue;
    for (const backend of backends) {
      status.textContent = `Running: ${scene.name} (${backend})…`;
      report.results.push(await runScene(scene, doc, backend, host));
      out.innerHTML = table(report);
    }
  }
  if (params.get("keep") !== "1") host.replaceChildren();
  status.textContent = "Done.";
  window.__bench = report;
}

document.querySelector("#start")?.addEventListener("click", () => void run());
if (new URLSearchParams(location.search).get("run") === "1") {
  run().catch((error: unknown) => {
    window.__benchError = String(error);
    const status = document.querySelector<HTMLElement>("#status");
    if (status) status.textContent = `Error: ${String(error)}`;
  });
}
