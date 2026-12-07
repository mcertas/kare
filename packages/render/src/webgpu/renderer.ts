/// <reference types="@webgpu/types" />
import { hitTestScene, type ResolvedScene } from "@kare/core";
import { type Mat2D } from "@kare/geometry";

import { DEFAULT_CANVAS_THEME, type Canvas2DTheme } from "../canvas2d";
import { IMAGE_CACHE_LIMIT, staleKeys } from "../image-cache";
import { splitSceneAt, type Renderer, type SceneGhost } from "../renderer";
import { viewMatrix } from "../viewport";
import { parseColor } from "./color";
import { FloatList } from "./geometry";
import { FX_FLOATS } from "./shaders";
import { createPipelines, SAMPLES, STENCIL_FORMAT } from "./pipelines";
import { createTextures } from "./textures";
import { createFrameBuilder } from "./frame";
import { type Op } from "./ops";

export interface WebGPURendererOptions {
  theme?: Canvas2DTheme;
  /** `editor`: çalışma alanı ve kağıt; `output`: yalnızca doküman alanı (kırpılmış). */
  mode?: "editor" | "output";
  /** `output` modunda zemin rengi; `null` saydam. Varsayılan: kağıt rengi. */
  background?: string | null;
  onImageLoad?: () => void;
  /** Aygıt kaybolunca (sürücü sıfırlandı vb.) çağrılır; çağıran Canvas2D'ye dönmeli. */
  onLost?: (reason: string) => void;
}

export interface WebGPURenderer extends Renderer {
  /** Bu sahneyi çizemiyorsa nedeni; çizebiliyorsa `null` (2.8'den beri her şeyi çizer). */
  unsupported(scene: ResolvedScene, ghosts?: readonly SceneGhost[]): string | null;
  /** Aygıt kaybolduysa ya da bir hata olduysa `false`. */
  ok(): boolean;
  destroy(): void;
}

/** Tarayıcıda WebGPU var mı (aygıt açılabilir mi ayrıca denenir). */
export function webgpuAvailable(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator && !!navigator.gpu;
}

/** Ara görüntü: çoklu örnekli renk + şablon, ve çözülmüş (okunabilir) hali. */
interface Target {
  msaa: GPUTexture;
  stencil: GPUTexture;
  resolve: GPUTexture;
}

/**
 * Tuvali en son hangi çizicinin yapılandırdığı. Aynı tuvale ikinci bir çizici kurulabilir (ör.
 * React efektinin yeniden çalışması); eskisi kapanırken yenisinin bağlamını bozmasın, her çizici
 * de çizmeden önce bağlamı gerekirse kendine yeniden yapılandırsın.
 */
const owners = new WeakMap<object, object>();

/**
 * WebGPU çizicisini kurar; WebGPU yoksa ya da aygıt açılamazsa `null` döner. `canvas`'ın
 * boyutunu çağıran ayarlar (Canvas2D tuvaliyle aynı).
 */
export async function createWebGPURenderer(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  options: WebGPURendererOptions = {},
): Promise<WebGPURenderer | null> {
  if (!webgpuAvailable()) return null;
  const adapter = await navigator.gpu.requestAdapter().catch(() => null);
  if (!adapter) return null;
  const device = await adapter.requestDevice().catch(() => null);
  if (!device) return null;
  const context = canvas.getContext("webgpu") as GPUCanvasContext | null;
  if (!context) {
    device.destroy();
    return null;
  }
  const format = navigator.gpu.getPreferredCanvasFormat();
  const self = {};
  const claim = () => {
    if (owners.get(canvas) === self) return;
    // COPY_SRC: karışım modunda arka plan ekran görüntüsünden kopyalanır.
    context.configure({
      device,
      format,
      alphaMode: "premultiplied",
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    owners.set(canvas, self);
  };
  claim();

  const theme = options.theme ?? DEFAULT_CANVAS_THEME;
  const output = options.mode === "output";
  const background = options.background === undefined ? theme.paper : options.background;
  let healthy = true;
  void device.lost.then((info) => {
    if (!healthy) return;
    healthy = false;
    options.onLost?.(info.message || "device lost");
  });
  device.onuncapturederror = (e) => {
    if (!healthy) return;
    healthy = false;
    options.onLost?.(e.error.message);
  };

  const {
    layout0,
    layout1,
    fxLayout,
    stencilPipelines,
    cover,
    paintDirect,
    imagePipeline,
    stampPipeline,
    compositeNormal,
    compositeBlend,
    blurPipeline,
    colorPipeline,
    particlePipeline,
  } = createPipelines(device, format);

  const {
    clampSampler,
    white,
    dummyGroup,
    images,
    load,
    lastUse,
    repeatTextures,
    clampTextures,
    imageTexture,
    state,
    brushes,
    tipTexture,
    labels,
    measure,
    label,
  } = createTextures(device, layout1, options.onImageLoad);

  // --- Kare başına tamponlar ---
  const stencilVerts = new FloatList(1 << 16);
  const coverVerts = new FloatList(1 << 12);
  const imageVerts = new FloatList(1 << 12);
  const stampVerts = new FloatList(1 << 14);
  const particleVerts = new FloatList(1 << 14);
  const paints = new FloatList(1 << 12);
  const stops = new FloatList(256);
  const fxData = new FloatList(FX_FLOATS * 4);
  const ops: Op[] = [];

  const buffers = new Map<string, GPUBuffer>();
  const bufferFor = (name: string, usage: number, bytes: number): GPUBuffer => {
    const size = Math.max(256, 2 ** Math.ceil(Math.log2(Math.max(bytes, 1))));
    const current = buffers.get(name);
    if (current && current.size >= size) return current;
    current?.destroy();
    const next = device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
    buffers.set(name, next);
    return next;
  };
  const writeList = (name: string, usage: number, list: FloatList): GPUBuffer => {
    const buffer = bufferFor(name, usage, list.length * 4);
    if (list.length > 0) device.queue.writeBuffer(buffer, 0, list.data.buffer, 0, list.length * 4);
    return buffer;
  };
  const viewBuffer = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  // --- Ara görüntüler (tuval boyutunda; kareler arasında yeniden kullanılır) ---
  let size = { width: 0, height: 0 };
  let root: { msaa: GPUTexture; stencil: GPUTexture } | null = null;
  const freeTargets: Target[] = [];
  const freePlain: GPUTexture[] = [];
  const allTargets: Target[] = [];
  const allPlain: GPUTexture[] = [];
  const resize = (width: number, height: number) => {
    if (size.width === width && size.height === height && root) return;
    root?.msaa.destroy();
    root?.stencil.destroy();
    for (const t of allTargets) {
      t.msaa.destroy();
      t.stencil.destroy();
      t.resolve.destroy();
    }
    for (const t of allPlain) t.destroy();
    allTargets.length = 0;
    allPlain.length = 0;
    freeTargets.length = 0;
    freePlain.length = 0;
    size = { width, height };
    root = {
      msaa: device.createTexture({
        size: [width, height],
        format,
        sampleCount: SAMPLES,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      }),
      stencil: device.createTexture({
        size: [width, height],
        format: STENCIL_FORMAT,
        sampleCount: SAMPLES,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      }),
    };
  };
  const plainTexture = (): GPUTexture => {
    const free = freePlain.pop();
    if (free) return free;
    const texture = device.createTexture({
      size: [size.width, size.height],
      format,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.COPY_SRC,
    });
    allPlain.push(texture);
    return texture;
  };
  const target = (): Target => {
    const free = freeTargets.pop();
    if (free) return free;
    const made: Target = {
      msaa: device.createTexture({
        size: [size.width, size.height],
        format,
        sampleCount: SAMPLES,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      }),
      stencil: device.createTexture({
        size: [size.width, size.height],
        format: STENCIL_FORMAT,
        sampleCount: SAMPLES,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      }),
      resolve: plainTexture(),
    };
    // Çözülmüş doku hedefe ait; serbest düz dokular listesine dönmez.
    allPlain.splice(allPlain.indexOf(made.resolve), 1);
    allTargets.push(made);
    return made;
  };

  /** Ara görüntülerin güncel boyutu (`resize` değiştirir). */
  const surface = () => size;

  const { addPaint, solid, coverQuad, fxSlot, buildScene, buildPaper } = createFrameBuilder({
    paints,
    imageTexture,
    stops,
    coverVerts,
    stencilVerts,
    ops,
    imageVerts,
    fxData,
    surface,
    brushes,
    tipTexture,
    stampVerts,
    measure,
    label,
    particleVerts,
    output,
    theme,
  });
  let destroyed = false;

  const renderer: WebGPURenderer = {
    unsupported(scene, ghosts = []) {
      // Ana hat modundaki onion skin (v2.23) Canvas2D ile çizilir.
      if (ghosts.some((g) => g.outline)) return "onion skin outlines";
      // Fırça dokusu ve ikili fırça (v2.26) şimdilik yalnızca Canvas2D'de.
      if (usesMaskedBrush(scene) || ghosts.some((g) => usesMaskedBrush(g.scene))) {
        return "brush grain or dual brush";
      }
      // Renk efektleri ve parçacıklar 2.24'ten beri WebGPU'da da çizilir.
      return null;
    },

    ok: () => healthy && !destroyed,

    render(scene, viewport, _overlay, ghosts = []) {
      if (!healthy || destroyed) return;
      const width = canvas.width;
      const height = canvas.height;
      if (width === 0 || height === 0) return;
      claim();
      resize(width, height);
      if (!root) return;
      state.frame++;
      state.brushSources = scene.brushes;
      const dpr = viewport.pixelRatio;
      const v = viewMatrix(viewport);
      const view: Mat2D = [dpr * v[0], dpr * v[1], dpr * v[2], dpr * v[3], dpr * v[4], dpr * v[5]];

      stencilVerts.reset();
      coverVerts.reset();
      imageVerts.reset();
      stampVerts.reset();
      particleVerts.reset();
      paints.reset();
      stops.reset();
      fxData.reset();
      ops.length = 0;

      if (!output) buildPaper(scene, view, viewport);
      else if (background !== null) {
        ops.push({
          kind: "paint",
          cover: coverQuad(
            {
              minX: view[4],
              minY: view[5],
              maxX: view[0] * scene.width + view[4],
              maxY: view[3] * scene.height + view[5],
            },
            solid(background, 1),
            0,
          ),
          texture: null,
        });
      }
      // Onion skin: komşu karelerin soluk kopyaları etkin katmanın altında (v2.23).
      const under = ghosts.find((g) => g.under !== undefined)?.under;
      const [below, above] = under ? splitSceneAt(scene, under) : [null, scene];
      if (below) buildScene(below, view, null);
      for (const ghost of ghosts) buildScene(ghost.scene, view, ghost);
      buildScene(above, view, null);

      // Boş tamponlar bağlanamaz: en az bir kayıt.
      if (paints.length === 0) addPaint({ opacity: 0 });
      if (stops.length === 0) stops.push(0, 0, 0, 0, 0, 0, 0, 0);
      if (fxData.length === 0) fxSlot([0, 0, 0, 0], [0, 0, 0, 0]);

      device.queue.writeBuffer(viewBuffer, 0, new Float32Array([width, height, 0, 0]));
      const paintBuffer = writeList("paints", GPUBufferUsage.STORAGE, paints);
      const stopBuffer = writeList("stops", GPUBufferUsage.STORAGE, stops);
      const stencilBuffer = writeList("stencil", GPUBufferUsage.VERTEX, stencilVerts);
      const coverBuffer = writeList("cover", GPUBufferUsage.VERTEX, coverVerts);
      const imageBuffer = writeList("image", GPUBufferUsage.VERTEX, imageVerts);
      const stampBuffer = writeList("stamp", GPUBufferUsage.VERTEX, stampVerts);
      const particleBuffer = writeList("particle", GPUBufferUsage.VERTEX, particleVerts);
      const fxBuffer = writeList("fx", GPUBufferUsage.UNIFORM, fxData);
      const group0 = device.createBindGroup({
        layout: layout0,
        entries: [
          { binding: 0, resource: { buffer: viewBuffer } },
          { binding: 1, resource: { buffer: paintBuffer } },
          { binding: 2, resource: { buffer: stopBuffer } },
        ],
      });
      const fxGroup = (
        content: GPUTexture,
        mask: GPUTexture | null,
        shadow: GPUTexture | null,
        backdrop: GPUTexture | null,
        glow: GPUTexture | null = null,
      ) =>
        device.createBindGroup({
          layout: fxLayout,
          entries: [
            { binding: 0, resource: clampSampler },
            { binding: 1, resource: content.createView() },
            { binding: 2, resource: (mask ?? white).createView() },
            { binding: 3, resource: (shadow ?? white).createView() },
            { binding: 4, resource: (backdrop ?? white).createView() },
            { binding: 5, resource: { buffer: fxBuffer, size: 64 } },
            { binding: 6, resource: (glow ?? white).createView() },
          ],
        });

      const swap = context.getCurrentTexture();
      const workspace = output ? ([0, 0, 0, 0] as const) : parseColor(theme.workspace);
      const encoder = device.createCommandEncoder();
      const rootTarget = root;
      /** Açık hedefler: kök (ekran) ve iç içe ara görüntüler. */
      const stack: (Target | null)[] = [null];
      const closed: Target[] = [];
      let pass: GPURenderPassEncoder | null = null;
      let current: GPURenderPipeline | null = null;
      let rootStarted = false;

      const begin = (t: Target | null, clear: boolean) => {
        const isRoot = t === null;
        const clearValue = isRoot
          ? {
              r: workspace[0] * workspace[3],
              g: workspace[1] * workspace[3],
              b: workspace[2] * workspace[3],
              a: workspace[3],
            }
          : { r: 0, g: 0, b: 0, a: 0 };
        pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: (isRoot ? rootTarget.msaa : t.msaa).createView(),
              resolveTarget: (isRoot ? swap : t.resolve).createView(),
              clearValue,
              loadOp: clear ? "clear" : "load",
              storeOp: "store",
            },
          ],
          depthStencilAttachment: {
            view: (isRoot ? rootTarget.stencil : t.stencil).createView(),
            stencilClearValue: 0,
            stencilLoadOp: "clear",
            stencilStoreOp: "discard",
          },
        });
        pass.setBindGroup(0, group0);
        pass.setStencilReference(0);
        current = null;
        if (isRoot && output) {
          // Çıktıda doküman alanının dışı kırpılır.
          const sx = Math.max(0, Math.floor(view[4]));
          const sy = Math.max(0, Math.floor(view[5]));
          const ex = Math.min(width, Math.ceil(view[0] * scene.width + view[4]));
          const ey = Math.min(height, Math.ceil(view[3] * scene.height + view[5]));
          pass.setScissorRect(sx, sy, Math.max(0, ex - sx), Math.max(0, ey - sy));
        }
      };
      const end = () => {
        pass?.end();
        pass = null;
      };
      const open = (): GPURenderPassEncoder => {
        if (pass) return pass;
        const t = stack[stack.length - 1] ?? null;
        const first = t === null && !rootStarted;
        if (t === null) rootStarted = true;
        begin(t, first);
        return pass as unknown as GPURenderPassEncoder;
      };
      const use = (p: GPURenderPassEncoder, pipeline: GPURenderPipeline, vertex: GPUBuffer) => {
        if (current !== pipeline) {
          p.setPipeline(pipeline);
          current = pipeline;
        }
        p.setVertexBuffer(0, vertex);
      };
      /** `source`'u bulanıklaştırır (iki geçiş); sonuç yeni bir düz doku. */
      const blurred = (source: GPUTexture, slots: readonly [number, number]) => {
        const middle = plainTexture();
        const out = plainTexture();
        const step = (from: GPUTexture, to: GPUTexture, slot: number) => {
          const p = encoder.beginRenderPass({
            colorAttachments: [
              {
                view: to.createView(),
                clearValue: { r: 0, g: 0, b: 0, a: 0 },
                loadOp: "clear",
                storeOp: "store",
              },
            ],
          });
          p.setPipeline(blurPipeline);
          p.setBindGroup(0, fxGroup(from, null, null, null), [slot * FX_FLOATS * 4]);
          p.draw(3);
          p.end();
        };
        step(source, middle, slots[0]);
        step(middle, out, slots[1]);
        freePlain.push(middle);
        return out;
      };

      /** Renk efektleri geçişi (v2.24): sonuç yeni bir düz doku. */
      const colored = (source: GPUTexture, slot: number) => {
        const out = plainTexture();
        const p = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: out.createView(),
              clearValue: { r: 0, g: 0, b: 0, a: 0 },
              loadOp: "clear",
              storeOp: "store",
            },
          ],
        });
        p.setPipeline(colorPipeline);
        p.setBindGroup(0, fxGroup(source, null, null, null), [slot * FX_FLOATS * 4]);
        p.draw(3);
        p.end();
        return out;
      };

      for (const op of ops) {
        if (op.kind === "push") {
          end();
          stack.push(target());
          begin(stack[stack.length - 1] ?? null, true);
          continue;
        }
        if (op.kind === "pop") {
          end();
          const t = stack.pop();
          if (t) closed.push(t);
          continue;
        }
        if (op.kind === "composite") {
          end();
          const mask = op.masked ? (closed.pop() ?? null) : null;
          const content = closed.pop();
          if (!content) continue;
          const temporary: GPUTexture[] = [];
          let source = content.resolve;
          if (op.color != null) {
            source = colored(source, op.color);
            temporary.push(source);
          }
          if (op.blur) {
            source = blurred(source, op.blur);
            temporary.push(source);
          }
          let shadow: GPUTexture | null = null;
          if (op.shadow) {
            shadow = op.shadow.blur ? blurred(source, op.shadow.blur) : source;
            if (shadow !== source) temporary.push(shadow);
          }
          // Işıma, süzgeçten geçmiş görüntünün bulanık kopyasından (Canvas2D'de gölgesi).
          let glow: GPUTexture | null = null;
          if (op.glow) {
            glow = op.glow.blur ? blurred(source, op.glow.blur) : source;
            if (glow !== source) temporary.push(glow);
          }
          // Karışım modunda arka plan (üstteki hedefin şu anki hali) bir kopyadan okunur.
          let backdrop: GPUTexture | null = null;
          if (op.mode !== 0) {
            const parent = stack[stack.length - 1] ?? null;
            if (parent === null && !rootStarted) {
              rootStarted = true;
              begin(null, true);
              end();
            }
            backdrop = plainTexture();
            temporary.push(backdrop);
            encoder.copyTextureToTexture(
              { texture: parent === null ? swap : parent.resolve },
              { texture: backdrop },
              [width, height],
            );
          }
          const p = open();
          p.setPipeline(op.mode === 0 ? compositeNormal : compositeBlend);
          current = null;
          p.setBindGroup(0, fxGroup(source, mask?.resolve ?? null, shadow, backdrop, glow), [
            op.slot * FX_FLOATS * 4,
          ]);
          p.draw(3);
          // Sonraki çizimler için ortak bağlama geri konur.
          p.setBindGroup(0, group0);
          freeTargets.push(content);
          if (mask) freeTargets.push(mask);
          freePlain.push(...temporary);
          continue;
        }
        const p = open();
        if (op.kind === "fill") {
          use(p, stencilPipelines[op.pipeline], stencilBuffer);
          p.draw(op.count, 1, op.first);
          use(p, cover, coverBuffer);
          p.setBindGroup(1, op.texture ?? dummyGroup);
          p.draw(6, 1, op.cover);
        } else if (op.kind === "paint") {
          use(p, paintDirect, coverBuffer);
          p.setBindGroup(1, op.texture ?? dummyGroup);
          p.draw(6, 1, op.cover);
        } else if (op.kind === "image") {
          use(p, imagePipeline, imageBuffer);
          p.setBindGroup(1, op.texture);
          p.draw(op.count, 1, op.first);
        } else if (op.kind === "particles") {
          use(p, particlePipeline, particleBuffer);
          p.draw(6, op.count, 0, op.first);
        } else {
          use(p, stampPipeline, stampBuffer);
          p.setBindGroup(1, op.texture);
          p.draw(6, op.count, 0, op.first);
        }
      }
      // Hiç çizim olmasa da ekran temizlensin.
      if (!rootStarted) open();
      end();
      device.queue.submit([encoder.finish()]);
      // Raster boyamada her darbe yeni bir resimdir: son çizimlerde kullanılmayanlar bırakılır
      // (dokular komutlar gönderildikten sonra silinir; WebGPU işi bitince serbest bırakır).
      for (const src of staleKeys(lastUse, state.frame, IMAGE_CACHE_LIMIT)) {
        const entry = images.get(src);
        if (entry instanceof Promise) continue;
        if (entry instanceof ImageBitmap) entry.close();
        images.delete(src);
        repeatTextures.get(src)?.texture.destroy();
        clampTextures.get(src)?.texture.destroy();
        repeatTextures.delete(src);
        clampTextures.delete(src);
        lastUse.delete(src);
      }
    },

    async prepare(scene) {
      const sources = [
        ...scene.layers.flatMap((layer) => (layer.kind === "image" ? [layer.src] : [])),
        ...scene.brushes.values(),
        ...scene.textures.values(),
      ];
      const pending: Promise<void>[] = [];
      for (const src of sources) {
        const hit = images.get(src);
        if (hit === undefined) pending.push(load(src));
        else if (hit instanceof Promise) pending.push(hit);
      }
      await Promise.all(pending);
      // Bütün komutlar bitsin (dışa aktarma ve ölçüm için).
      await device.queue.onSubmittedWorkDone();
    },

    hitTest(scene, point, tolerance) {
      return hitTestScene(scene, point, tolerance);
    },

    destroy() {
      destroyed = true;
      for (const b of buffers.values()) b.destroy();
      for (const l of labels.values()) l.entry.texture.destroy();
      root?.msaa.destroy();
      root?.stencil.destroy();
      for (const t of allTargets) {
        t.msaa.destroy();
        t.stencil.destroy();
        t.resolve.destroy();
      }
      for (const t of allPlain) t.destroy();
      if (owners.get(canvas) === self) {
        context.unconfigure();
        owners.delete(canvas);
      }
      device.destroy();
    },
  };
  return renderer;
}

/** Sahnede dokulu ya da ikili fırçalı çizgi var mı (v2.26)? */
function usesMaskedBrush(scene: ResolvedScene): boolean {
  return scene.layers.some(
    (layer) =>
      layer.kind === "vector" &&
      layer.shapes.some((shape) => {
        const settings = shape.style.brush?.settings;
        return settings?.grain !== undefined || settings?.dual !== undefined;
      }),
  );
}
