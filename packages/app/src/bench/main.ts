import { evaluate, type KareDocument } from "@kare/core";
import { createCanvas2DRenderer, createViewport, fitRect, type Renderer } from "@kare/render";
import { FRAMES, SCENES } from "./scenes";

// Çizim ölçümü (bench.html, yalnızca geliştirme): her sahnede kare süresini hesaplama
// (`evaluate`) ve çizim (`renderer.render`) olarak ayırır. Üç ölçüm:
//  1. Döngü: requestAnimationFrame ile 240 kare; JS süreleri ve kareler arası süre (gerçek FPS,
//     ekran kartının işi de bu aralığa yansır).
//  2. Boşaltmalı: çizimden sonra 1 piksel okunur (getImageData), böylece ekran kartının işi de
//     beklenir; ayrı bir tuvalde yapılır ki birinci ölçümün tuvali CPU'ya taşınmasın.
//  3. Boş döngü: ekranın kendi kare aralığı (karşılaştırma için).
// Kullanım: /bench.html?run=1 (hepsi) ya da ?run=1&scenes=shapes500,brush

interface Stats {
  median: number;
  p95: number;
  max: number;
}

export interface SceneResult {
  id: string;
  name: string;
  evaluate: Stats;
  render: Stats;
  /** Kareler arası süre (ms); ekranın aralığına yakınsa kare kaçmıyor. */
  interval: Stats;
  fps: number;
  /** Çizim + ekran kartının bitirmesi (boşaltmalı ölçüm). */
  renderFlushed: Stats;
}

export interface BenchReport {
  userAgent: string;
  devicePixelRatio: number;
  canvas: { width: number; height: number };
  displayInterval: number;
  results: SceneResult[];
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

function makeCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${WIDTH}px`;
  canvas.style.height = `${HEIGHT}px`;
  canvas.width = Math.round(WIDTH * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  return { canvas, ctx };
}

function drawer(ctx: CanvasRenderingContext2D, doc: KareDocument) {
  const renderer: Renderer = createCanvas2DRenderer(ctx, { mode: "output" });
  const dpr = window.devicePixelRatio || 1;
  const viewport = fitRect(
    createViewport(WIDTH, HEIGHT, dpr),
    { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height },
    0,
  );
  return {
    renderer,
    frame(f: number) {
      const t0 = performance.now();
      const scene = evaluate(doc, f % FRAMES);
      const t1 = performance.now();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      renderer.render(scene, viewport);
      const t2 = performance.now();
      return { evaluate: t1 - t0, render: t2 - t1, scene };
    },
  };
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
  id: string,
  name: string,
  doc: KareDocument,
  host: HTMLElement,
): Promise<SceneResult> {
  const { canvas, ctx } = makeCanvas();
  host.replaceChildren(canvas);
  const d = drawer(ctx, doc);
  // Resimler ve fırça görüntüleri önce yüklensin; ısınma (JIT, önbellekler).
  await d.renderer.prepare(evaluate(doc, 0));
  for (let f = 0; f < 20; f++) {
    d.frame(f);
    await nextFrame();
  }

  const ev: number[] = [];
  const re: number[] = [];
  const gaps: number[] = [];
  let last = await nextFrame();
  for (let f = 0; f < LOOP_FRAMES; f++) {
    const t = d.frame(f);
    ev.push(t.evaluate);
    re.push(t.render);
    const now = await nextFrame();
    gaps.push(now - last);
    last = now;
  }
  const total = gaps.reduce((a, b) => a + b, 0);

  // Boşaltmalı ölçüm ayrı tuvalde.
  const flush = makeCanvas();
  host.append(flush.canvas);
  const df = drawer(flush.ctx, doc);
  await df.renderer.prepare(evaluate(doc, 0));
  df.frame(0);
  flush.ctx.getImageData(0, 0, 1, 1);
  const flushed: number[] = [];
  for (let f = 0; f < FLUSH_FRAMES; f++) {
    const scene = evaluate(doc, (f * 3) % FRAMES);
    const t1 = performance.now();
    flush.ctx.setTransform(1, 0, 0, 1, 0, 0);
    flush.ctx.clearRect(0, 0, flush.canvas.width, flush.canvas.height);
    df.renderer.render(
      scene,
      fitRect(
        createViewport(WIDTH, HEIGHT, window.devicePixelRatio || 1),
        { x: 0, y: 0, width: doc.meta.width, height: doc.meta.height },
        0,
      ),
    );
    flush.ctx.getImageData(0, 0, 1, 1);
    flushed.push(performance.now() - t1);
    await nextFrame();
  }
  flush.canvas.remove();

  return {
    id,
    name,
    evaluate: stats(ev),
    render: stats(re),
    interval: stats(gaps),
    fps: (gaps.length / total) * 1000,
    renderFlushed: stats(flushed),
  };
}

const ms = (s: Stats) => `${s.median.toFixed(1)} / ${s.p95.toFixed(1)}`;

function table(report: BenchReport): string {
  const rows = report.results
    .map(
      (r) =>
        `<tr><td>${r.name}</td><td>${ms(r.evaluate)}</td><td>${ms(r.render)}</td><td>${ms(r.renderFlushed)}</td><td>${ms(r.interval)}</td><td>${r.fps.toFixed(0)}</td></tr>`,
    )
    .join("");
  return `<p>${report.userAgent}<br>DPR ${report.devicePixelRatio}, canvas ${report.canvas.width}×${report.canvas.height}, display interval ${report.displayInterval.toFixed(1)} ms</p>
<table><thead><tr><th>Scene</th><th>evaluate ms (median / p95)</th><th>render ms</th><th>render + GPU ms</th><th>frame interval ms</th><th>FPS</th></tr></thead><tbody>${rows}</tbody></table>`;
}

async function run() {
  const status = document.querySelector<HTMLElement>("#status");
  const host = document.querySelector<HTMLElement>("#stage");
  const out = document.querySelector<HTMLElement>("#results");
  if (!status || !host || !out) return;
  const wanted = new URLSearchParams(location.search).get("scenes")?.split(",");
  const scenes = SCENES.filter((s) => !wanted || wanted.includes(s.id));
  const dpr = window.devicePixelRatio || 1;
  const report: BenchReport = {
    userAgent: navigator.userAgent,
    devicePixelRatio: dpr,
    canvas: { width: Math.round(WIDTH * dpr), height: Math.round(HEIGHT * dpr) },
    displayInterval: await displayInterval(),
    results: [],
  };
  for (const scene of scenes) {
    status.textContent = `Running: ${scene.name}…`;
    report.results.push(await runScene(scene.id, scene.name, scene.build(), host));
    out.innerHTML = table(report);
  }
  host.replaceChildren();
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
