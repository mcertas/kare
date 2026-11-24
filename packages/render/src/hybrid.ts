import { EMPTY_OVERLAY, hitTestScene, type ResolvedScene } from "@kare/core";
import {
  createCanvas2DRenderer,
  DEFAULT_CANVAS_THEME,
  drawEditorOverlay,
  type Canvas2DOptions,
} from "./canvas2d";
import type { Renderer, SceneGhost } from "./renderer";
import type { WebGPURenderer } from "./webgpu/renderer";

// Karma çizici (v2.8, ADR 0051): sahneyi WebGPU çizebiliyorsa o çizer (alttaki tuvalde), editör
// yardımcıları üstteki Canvas2D tuvalinde kalır. WebGPU yoksa, kapalıysa, aygıt kaybolduysa ya
// da sahnede henüz desteklemediği bir özellik varsa her şeyi Canvas2D çizer.

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type RendererBackend = "webgpu" | "canvas2d";

export interface RendererStatus {
  readonly backend: RendererBackend;
  /** Canvas2D çizdiyse nedeni (ör. "layer effects", "WebGPU is off"). */
  readonly reason: string | null;
}

export interface HybridRendererOptions extends Canvas2DOptions {
  /** Kullanılan arka uç değişince (ör. WebGPU tuvalini göstermek/gizlemek için). */
  onBackendChange?: (status: RendererStatus) => void;
}

export interface HybridRenderer extends Renderer {
  /** WebGPU çizicisini bağlar (kurulum zaman uyumsuz biter) ya da kaldırır. */
  setGpu(gpu: WebGPURenderer | null): void;
  /** Kullanıcı tercihi: `false` ise hep Canvas2D. */
  setGpuEnabled(enabled: boolean): void;
  /** Son karede kullanılan arka uç. */
  status(): RendererStatus;
}

export function createHybridRenderer(
  ctx: Context2D,
  options: HybridRendererOptions = {},
): HybridRenderer {
  const canvas2d = createCanvas2DRenderer(ctx, options);
  const theme = options.theme ?? DEFAULT_CANVAS_THEME;
  const output = options.mode === "output";
  let gpu: WebGPURenderer | null = null;
  let enabled = true;
  let last: RendererStatus = { backend: "canvas2d", reason: "WebGPU is starting" };

  const report = (next: RendererStatus) => {
    const changed = next.backend !== last.backend || next.reason !== last.reason;
    last = next;
    if (changed) options.onBackendChange?.(next);
  };

  const choose = (scene: ResolvedScene, ghosts: readonly SceneGhost[]): RendererStatus => {
    if (!enabled) return { backend: "canvas2d", reason: "WebGPU is off" };
    if (!gpu) return { backend: "canvas2d", reason: "WebGPU isn't available" };
    if (!gpu.ok()) return { backend: "canvas2d", reason: "WebGPU stopped working" };
    const missing = gpu.unsupported(scene, ghosts);
    return missing ? { backend: "canvas2d", reason: missing } : { backend: "webgpu", reason: null };
  };

  return {
    render(scene, viewport, overlay = EMPTY_OVERLAY, ghosts = []) {
      let status = choose(scene, ghosts);
      if (status.backend === "webgpu" && gpu) {
        try {
          gpu.render(scene, viewport, overlay, ghosts);
        } catch (error) {
          // Beklenmeyen bir WebGPU hatası çizimi durdurmasın: bu ve sonraki kareler Canvas2D.
          console.error("WebGPU drawing failed; using Canvas2D", error);
          gpu = null;
          status = { backend: "canvas2d", reason: "WebGPU stopped working" };
        }
      }
      if (status.backend === "webgpu") {
        if (output) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        } else {
          drawEditorOverlay(ctx, scene, viewport, overlay, theme);
        }
      } else {
        canvas2d.render(scene, viewport, overlay, ghosts);
      }
      report(status);
    },

    async prepare(scene) {
      await Promise.all([canvas2d.prepare(scene), gpu?.prepare(scene)]);
    },

    hitTest(scene, point, tolerance) {
      return hitTestScene(scene, point, tolerance);
    },

    setGpu(next) {
      gpu = next;
    },

    setGpuEnabled(next) {
      enabled = next;
    },

    status: () => last,
  };
}
