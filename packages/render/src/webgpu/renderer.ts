/// <reference types="@webgpu/types" />
import {
  particleMatrix,
  hasVariableWidth,
  hasColorEffects,
  hitTestScene,
  noteBoxSize,
  strokeOutline,
  strokeRuns,
  type BlendMode,
  type Contour,
  type NoteContent,
  type ResolvedLayer,
  type ResolvedScene,
  type ResolvedShape,
  type ShapeStyle,
  type TextContent,
} from "@kare/core";
import {
  invert,
  multiply,
  rotation,
  scaling,
  translation,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import { createBrushImages, shapeStamps, type BrushImage } from "../brushes";
import {
  DEFAULT_CANVAS_THEME,
  drawNote,
  drawText,
  textFont,
  withGuides,
  type Canvas2DTheme,
} from "../canvas2d";
import { IMAGE_CACHE_LIMIT, staleKeys } from "../image-cache";
import { splitSceneAt, type Renderer, type SceneGhost } from "../renderer";
import { viewMatrix, type Viewport } from "../viewport";
import { parseColor, type RGBA } from "./color";
import {
  boundsOf,
  FLATTEN_TOLERANCE,
  FloatList,
  flattenContour,
  flattenInLayer,
  matrixScale,
  pushFan,
  strokePolyline,
  transformPolygon,
  type Box,
} from "./geometry";
import {
  BLUR,
  COLOR,
  COMPOSITE,
  COVER,
  FX_FLOATS,
  IMAGE,
  PAINT_FLOATS,
  PARTICLE,
  STAMP,
  STENCIL,
} from "./shaders";

// WebGPU çizicisi (v2.8, ADR 0051). Sahne her karede bir çizim listesine çevrilir. Dolgular
// "önce şablon, sonra kaplama" ile (sarım kuralı birebir), kenarlar 4× çoklu örnekleme (MSAA) ile
// yumuşatılır. Fırça damgaları örnekli (instanced) dörtgenler, bükülen resimler dokulu
// üçgenlerdir. Efekti, karışım modu ya da yarı saydamlığı olan kaplar, maskeler ve yamalar
// (2. bölüm) Canvas2D'deki gibi önce ayrı bir görüntüye çizilir, sonra bulanıklık, gölge,
// maske ve karışım moduyla birleştirilir. Metin ve notlar Canvas2D ile küçük bir görüntüye
// basılıp doku olarak çizilir. Editör yardımcıları üstteki Canvas2D tuvalindedir (hybrid.ts).

const SAMPLES = 4;
/** Parçacık örneği: merkez, u, v, tür (+boşluk), renk = 12 × f32. */
const PARTICLE_FLOATS = 12;
const PARTICLE_KIND: Record<"dot" | "square" | "streak", number> = { dot: 0, square: 1, streak: 2 };
const STENCIL_FORMAT: GPUTextureFormat = "stencil8";
/** Bulanıklığın bir yöndeki en çok örnek sayısı (büyük yarıçapta örnekler seyrekleşir). */
const MAX_BLUR_TAPS = 48;
/** Metin/not görüntülerinin önbelleği (her biri bir doku). */
const MAX_LABELS = 96;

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

/** Karışım modlarının birleştirme gölgelendiricisindeki numaraları (0: sabit src-over). */
const BLEND: Record<BlendMode, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  overlay: 3,
  darken: 4,
  lighten: 5,
  add: 6,
};

type Op =
  | {
      kind: "fill";
      pipeline: "nonzero" | "evenodd" | "union";
      first: number;
      count: number;
      cover: number;
      texture: GPUBindGroup | null;
    }
  | { kind: "paint"; cover: number; texture: GPUBindGroup | null }
  | { kind: "image"; first: number; count: number; texture: GPUBindGroup }
  | { kind: "stamps"; first: number; count: number; texture: GPUBindGroup }
  /** Parçacıklar (v2.24): örnekli dörtgenler. */
  | { kind: "particles"; first: number; count: number }
  /** Boş bir ara görüntü açar; sonraki çizimler ona gider. */
  | { kind: "push" }
  /** Ara görüntüyü kapatır; birleştirilmeyi bekler. */
  | { kind: "pop" }
  /** Kapatılan görüntüyü (ve maskesini) efektlerle üstteki görüntüye koyar. */
  | {
      kind: "composite";
      slot: number;
      mode: number;
      masked: boolean;
      blur: readonly [number, number] | null;
      shadow: { readonly blur: readonly [number, number] | null } | null;
      /** Renk efektleri geçişinin kaydı (v2.24); yoksa `null`. */
      color?: number | null;
      /** Işımanın bulanıklığı (v2.24); ışıma yoksa `null`. */
      glow?: { readonly blur: readonly [number, number] | null } | null;
    };

type TextureEntry = { texture: GPUTexture; group: GPUBindGroup; width: number; height: number };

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

const isContainer = (layer: ResolvedLayer) =>
  layer.kind === "group" ||
  layer.kind === "bone" ||
  layer.kind === "switch" ||
  layer.kind === "warp";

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

  // --- Bağlama düzenleri ve boru hatları ---
  const layout0 = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "read-only-storage" },
      },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
    ],
  });
  const layout1 = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const fxLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      {
        binding: 5,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: 64 },
      },
      // Işımanın bulanık kopyası (v2.24).
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const stencilLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
  const texturedLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0, layout1] });
  const fxPipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [fxLayout] });

  const blend: GPUBlendState = {
    color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
    alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
  };
  const keep: GPUStencilFaceState = { compare: "always", passOp: "keep", failOp: "keep" };
  const keepStencil: GPUDepthStencilState = {
    format: STENCIL_FORMAT,
    stencilFront: keep,
    stencilBack: keep,
  };
  const multisample: GPUMultisampleState = { count: SAMPLES };

  const stencilModule = device.createShaderModule({ code: STENCIL });
  const stencilPipeline = (front: GPUStencilOperation, back: GPUStencilOperation) =>
    device.createRenderPipeline({
      layout: stencilLayout,
      vertex: {
        module: stencilModule,
        entryPoint: "vs",
        buffers: [
          { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] },
        ],
      },
      fragment: { module: stencilModule, entryPoint: "fs", targets: [{ format, writeMask: 0 }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: {
        format: STENCIL_FORMAT,
        stencilFront: { compare: "always", passOp: front, failOp: "keep" },
        stencilBack: { compare: "always", passOp: back, failOp: "keep" },
      },
      multisample,
    });
  const stencilPipelines = {
    nonzero: stencilPipeline("increment-wrap", "decrement-wrap"),
    evenodd: stencilPipeline("invert", "invert"),
    union: stencilPipeline("increment-clamp", "increment-clamp"),
  };

  const coverModule = device.createShaderModule({ code: COVER });
  const coverPipeline = (stencil: GPUStencilFaceState) =>
    device.createRenderPipeline({
      layout: texturedLayout,
      vertex: {
        module: coverModule,
        entryPoint: "vs",
        buffers: [
          {
            arrayStride: 12,
            attributes: [
              { shaderLocation: 0, offset: 0, format: "float32x2" },
              { shaderLocation: 1, offset: 8, format: "float32" },
            ],
          },
        ],
      },
      fragment: { module: coverModule, entryPoint: "fs", targets: [{ format, blend }] },
      primitive: { topology: "triangle-list", cullMode: "none" },
      depthStencil: { format: STENCIL_FORMAT, stencilFront: stencil, stencilBack: stencil },
      multisample,
    });
  // Kaplama: şablonu dolu örneklerde boyar ve şablonu sıfırlar (sonraki şekil için).
  const cover = coverPipeline({ compare: "not-equal", passOp: "zero", failOp: "keep" });
  const paintDirect = coverPipeline(keep);

  const imageModule = device.createShaderModule({ code: IMAGE });
  const imagePipeline = device.createRenderPipeline({
    layout: texturedLayout,
    vertex: {
      module: imageModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 20,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32" },
          ],
        },
      ],
    },
    fragment: { module: imageModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });

  const stampModule = device.createShaderModule({ code: STAMP });
  const stampPipeline = device.createRenderPipeline({
    layout: texturedLayout,
    vertex: {
      module: stampModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: 32,
          stepMode: "instance",
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32x2" },
            { shaderLocation: 3, offset: 24, format: "float32x2" },
          ],
        },
      ],
    },
    fragment: { module: stampModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });

  const compositeModule = device.createShaderModule({ code: COMPOSITE });
  const compositePipeline = (withBlend: boolean) =>
    device.createRenderPipeline({
      layout: fxPipelineLayout,
      vertex: { module: compositeModule, entryPoint: "vs" },
      fragment: {
        module: compositeModule,
        entryPoint: "fs",
        // Karışım modunda arka plan gölgelendiricide okunur ve sonuç olduğu gibi yazılır.
        targets: [withBlend ? { format, blend } : { format }],
      },
      primitive: { topology: "triangle-list" },
      depthStencil: keepStencil,
      multisample,
    });
  const compositeNormal = compositePipeline(true);
  const compositeBlend = compositePipeline(false);
  const blurModule = device.createShaderModule({ code: BLUR });
  const blurPipeline = device.createRenderPipeline({
    layout: fxPipelineLayout,
    vertex: { module: blurModule, entryPoint: "vs" },
    fragment: { module: blurModule, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const colorModule = device.createShaderModule({ code: COLOR });
  const colorPipeline = device.createRenderPipeline({
    layout: fxPipelineLayout,
    vertex: { module: colorModule, entryPoint: "vs" },
    fragment: { module: colorModule, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const particleModule = device.createShaderModule({ code: PARTICLE });
  const particlePipeline = device.createRenderPipeline({
    layout: stencilLayout,
    vertex: {
      module: particleModule,
      entryPoint: "vs",
      buffers: [
        {
          arrayStride: PARTICLE_FLOATS * 4,
          stepMode: "instance",
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32x2" },
            { shaderLocation: 3, offset: 24, format: "float32x2" },
            { shaderLocation: 4, offset: 32, format: "float32x4" },
          ],
        },
      ],
    },
    fragment: { module: particleModule, entryPoint: "fs", targets: [{ format, blend }] },
    primitive: { topology: "triangle-list", cullMode: "none" },
    depthStencil: keepStencil,
    multisample,
  });

  // --- Dokular ---
  const sampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    addressModeU: "repeat",
    addressModeV: "repeat",
  });
  const clampSampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const bindTexture = (texture: GPUTexture, s: GPUSampler) =>
    device.createBindGroup({
      layout: layout1,
      entries: [
        { binding: 0, resource: s },
        { binding: 1, resource: texture.createView() },
      ],
    });
  const white = device.createTexture({
    size: [1, 1],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: white }, new Uint8Array([255, 255, 255, 255]), {}, [1, 1]);
  const dummyGroup = bindTexture(white, clampSampler);

  type Source = ImageBitmap | OffscreenCanvas | HTMLCanvasElement;
  /** Görüntüyü küçülen kopyalarıyla (mipmap) dokuya yükler; küçük basılan fırçalar kırpışmasın. */
  const upload = (source: Source, repeat: boolean): TextureEntry => {
    const width = Math.max(1, source.width);
    const height = Math.max(1, source.height);
    const levels = Math.floor(Math.log2(Math.max(width, height))) + 1;
    const texture = device.createTexture({
      size: [width, height],
      format: "rgba8unorm",
      mipLevelCount: levels,
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    device.queue.copyExternalImageToTexture({ source }, { texture, premultipliedAlpha: true }, [
      width,
      height,
    ]);
    let previous: Source = source;
    let w = width;
    let h = height;
    for (let level = 1; level < levels; level++) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      const next = new OffscreenCanvas(w, h);
      const ctx = next.getContext("2d");
      if (!ctx) break;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(previous, 0, 0, w, h);
      device.queue.copyExternalImageToTexture(
        { source: next },
        { texture, mipLevel: level, premultipliedAlpha: true },
        [w, h],
      );
      previous = next;
    }
    return { texture, group: bindTexture(texture, repeat ? sampler : clampSampler), width, height };
  };

  /** `src` adresli resimler (katman resimleri, dokular, içe aktarılan fırçalar). */
  const images = new Map<string, ImageBitmap | Promise<void> | "failed">();
  const load = (src: string): Promise<void> => {
    const pending = fetch(src)
      .then((r) => r.blob())
      .then((blob) => createImageBitmap(blob))
      .then(
        (bitmap) => {
          images.set(src, bitmap);
          options.onImageLoad?.();
        },
        () => {
          images.set(src, "failed");
        },
      );
    images.set(src, pending);
    return pending;
  };
  /** Resmin son kullanıldığı çizim (v2.10.1): kullanılmayan resim ve dokular bırakılır. */
  const lastUse = new Map<string, number>();
  const bitmapOf = (src: string): ImageBitmap | null => {
    lastUse.set(src, frameNumber);
    const hit = images.get(src);
    if (hit instanceof ImageBitmap) return hit;
    if (hit === undefined) void load(src);
    return null;
  };
  const repeatTextures = new Map<string, TextureEntry>();
  const clampTextures = new Map<string, TextureEntry>();
  const imageTexture = (src: string, repeat: boolean): TextureEntry | null => {
    lastUse.set(src, frameNumber);
    const store = repeat ? repeatTextures : clampTextures;
    const hit = store.get(src);
    if (hit) return hit;
    const bitmap = bitmapOf(src);
    if (!bitmap) return null;
    const entry = upload(bitmap, repeat);
    store.set(src, entry);
    return entry;
  };

  let brushSources: ReadonlyMap<string, string> = new Map();
  const brushes = createBrushImages((id) => {
    const src = brushSources.get(id);
    return src ? bitmapOf(src) : null;
  });
  const tipTextures = new WeakMap<object, TextureEntry>();
  const tipTexture = (image: BrushImage): TextureEntry => {
    const hit = tipTextures.get(image);
    if (hit) return hit;
    const entry = upload(image as Source, false);
    tipTextures.set(image, entry);
    return entry;
  };

  // --- Metin ve not görüntüleri ---
  /** Katman koordinatındaki kutu ve onu kaplayan doku. */
  interface Label {
    entry: TextureEntry;
    x: number;
    y: number;
    w: number;
    h: number;
    used: number;
  }
  const labels = new Map<string, Label>();
  let frameNumber = 0;
  const measure = new OffscreenCanvas(1, 1).getContext("2d");
  /** Görüntünün çözünürlüğü: piksel/birim, dörtte bir oktavlık basamaklarla (yakınlaştırırken her karede yeniden basılmasın). */
  const labelScale = (s: number, w: number, h: number) => {
    let k = 2 ** (Math.ceil(Math.log2(Math.max(s, 1e-3)) * 4) / 4);
    const largest = Math.max(w, h) * k;
    if (largest > 4096) k *= 4096 / largest;
    return k;
  };
  const label = (
    key: string,
    box: { x: number; y: number; w: number; h: number },
    s: number,
    paint: (ctx: OffscreenCanvasRenderingContext2D) => void,
  ): Label | null => {
    if (box.w <= 0 || box.h <= 0) return null;
    const k = labelScale(s, box.w, box.h);
    const full = `${key}|${k}`;
    const hit = labels.get(full);
    if (hit) {
      hit.used = frameNumber;
      return hit;
    }
    const surface = new OffscreenCanvas(
      Math.max(1, Math.ceil(box.w * k)),
      Math.max(1, Math.ceil(box.h * k)),
    );
    const ctx = surface.getContext("2d");
    if (!ctx) return null;
    ctx.scale(k, k);
    ctx.translate(-box.x, -box.y);
    paint(ctx);
    const made: Label = { entry: upload(surface, false), ...box, used: frameNumber };
    labels.set(full, made);
    if (labels.size > MAX_LABELS) {
      // Bu ve önceki karede kullanılmayanlar atılır (dokuları serbest kalır).
      for (const [k2, l] of labels) {
        if (l.used < frameNumber - 1) {
          l.entry.texture.destroy();
          labels.delete(k2);
        }
      }
    }
    return made;
  };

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

  // --- Boyalar ---
  /** Boya kaydı ekler, sırasını döndürür. */
  const addPaint = (values: {
    color?: RGBA;
    kind?: number;
    firstStop?: number;
    stopCount?: number;
    opacity: number;
    inv?: Mat2D;
    size?: readonly [number, number];
    geo?: readonly [number, number, number, number];
    sigma?: number;
  }): number => {
    const c = values.color ?? [0, 0, 0, 1];
    const inv = values.inv ?? [1, 0, 0, 1, 0, 0];
    const geo = values.geo ?? [0, 0, 0, 0];
    const sz = values.size ?? [1, 1];
    paints.push(
      c[0],
      c[1],
      c[2],
      c[3] * values.opacity,
      values.kind ?? 0,
      values.firstStop ?? 0,
      values.stopCount ?? 0,
      values.opacity,
      inv[0],
      inv[1],
      inv[2],
      inv[3],
      inv[4],
      inv[5],
      sz[0],
      sz[1],
      geo[0],
      geo[1],
      geo[2],
      geo[3],
      values.sigma ?? 0,
      0,
      0,
      0,
    );
    return paints.length / PAINT_FLOATS - 1;
  };
  const solid = (color: string, opacity: number) => addPaint({ color: parseColor(color), opacity });

  /** Şeklin dolgu boyası (doku → gradyan → düz renk, Canvas2D'deki `fillPaint` sırası). */
  const fillPaint = (
    style: ShapeStyle,
    fill: string,
    m: Mat2D,
    opacity: number,
    scene: ResolvedScene,
  ): { paint: number; texture: GPUBindGroup | null } => {
    const texture = style.fillTexture;
    const src = texture && scene.textures.get(texture.textureId);
    const entry = src ? imageTexture(src, true) : null;
    if (texture && entry) {
      const pattern = multiply(
        multiply(
          translation(texture.x ?? 0, texture.y ?? 0),
          rotation((texture.angle * Math.PI) / 180),
        ),
        scaling(texture.scale),
      );
      const inv = invert(multiply(m, pattern));
      if (inv) {
        return {
          paint: addPaint({ kind: 3, opacity, inv, size: [entry.width, entry.height] }),
          texture: entry.group,
        };
      }
    }
    const gradient = style.fillGradient;
    const inv = invert(m);
    if (gradient && gradient.stops.length >= 2 && inv) {
      const firstStop = stops.length / 8;
      for (const stop of gradient.stops) {
        const c = parseColor(stop.color);
        stops.push(c[0], c[1], c[2], c[3], Math.min(1, Math.max(0, stop.offset)), 0, 0, 0);
      }
      const { from, to } = gradient;
      const radial = gradient.type === "radial";
      return {
        paint: addPaint({
          kind: radial ? 2 : 1,
          firstStop,
          stopCount: gradient.stops.length,
          opacity,
          inv,
          geo: radial
            ? [from.x, from.y, Math.hypot(to.x - from.x, to.y - from.y), 0]
            : [from.x, from.y, to.x, to.y],
        }),
        texture: null,
      };
    }
    return { paint: solid(fill, opacity), texture: null };
  };

  /** Kutunun kaplama dörtgeni (iki üçgen); ilk köşenin sırası. */
  const coverQuad = (box: Box, paint: number, pad = 1): number => {
    const first = coverVerts.length / 3;
    const x0 = box.minX - pad;
    const y0 = box.minY - pad;
    const x1 = box.maxX + pad;
    const y1 = box.maxY + pad;
    coverVerts.push(
      x0,
      y0,
      paint,
      x1,
      y0,
      paint,
      x0,
      y1,
      paint,
      x1,
      y0,
      paint,
      x1,
      y1,
      paint,
      x0,
      y1,
      paint,
    );
    return first;
  };

  /** Şablon geometrisi `[from, stencilVerts.length)` için dolgu işlemi ekler. */
  const addFill = (
    pipeline: "nonzero" | "evenodd" | "union",
    from: number,
    paint: { paint: number; texture: GPUBindGroup | null },
  ) => {
    const box = boundsOf(stencilVerts, from, stencilVerts.length);
    if (!box) return;
    ops.push({
      kind: "fill",
      pipeline,
      first: from / 2,
      count: (stencilVerts.length - from) / 2,
      cover: coverQuad(box, paint.paint),
      texture: paint.texture,
    });
  };

  /** Dokulu dörtgen (katman koordinatındaki kutu `m` ile). */
  const addQuad = (
    m: Mat2D,
    box: { x: number; y: number; w: number; h: number },
    alpha: number,
    texture: GPUBindGroup,
  ) => {
    const first = imageVerts.length / 5;
    const put = (x: number, y: number, u: number, v: number) =>
      imageVerts.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], u, v, alpha);
    const { x, y, w, h } = box;
    put(x, y, 0, 0);
    put(x + w, y, 1, 0);
    put(x, y + h, 0, 1);
    put(x + w, y, 1, 0);
    put(x + w, y + h, 1, 1);
    put(x, y + h, 0, 1);
    ops.push({ kind: "image", first, count: 6, texture });
  };

  // --- Efekt kayıtları ---
  const fxSlot = (
    a: readonly number[],
    b: readonly number[],
    c: readonly number[] = [0, 0, 0, 0],
    d: readonly number[] = [0, 0, 0, 0],
  ) => {
    const slot = fxData.length / FX_FLOATS;
    fxData.push(...a, ...b, ...c, ...d);
    while (fxData.length < (slot + 1) * FX_FLOATS) fxData.push(0);
    return slot;
  };
  /** Bulanıklığın iki geçişi (yatay, dikey); çok küçükse `null`. */
  const blurSlots = (sigma: number): readonly [number, number] | null => {
    if (!(sigma >= 0.3)) return null;
    const taps = Math.min(MAX_BLUR_TAPS, Math.ceil(3 * sigma));
    const step = (3 * sigma) / taps;
    const b = [step, 0, size.width, size.height];
    return [fxSlot([1, 0, sigma, taps], b), fxSlot([0, 1, sigma, taps], b)];
  };

  // --- Sahneden çizim listesine ---
  const outlineCache = new WeakMap<Contour, { width: number; polygons: Vec2[][] }>();
  const outlineOf = (contour: Contour, width: number) => {
    const hit = outlineCache.get(contour);
    if (hit && hit.width === width) return hit.polygons;
    const polygons = strokeOutline(contour, width);
    outlineCache.set(contour, { width, polygons });
    return polygons;
  };

  const drawShape = (
    shape: ResolvedShape,
    m: Mat2D,
    opacity: number,
    scene: ResolvedScene,
    fillsOnly: boolean,
    tint: string | null,
  ) => {
    const { fill, stroke, strokeWidth, fillRule } = shape.style;
    const closed = shape.contours.filter((c) => c.closed && c.points.length > 1);
    if (fill !== null && closed.length > 0) {
      const from = stencilVerts.length;
      for (const contour of closed) {
        pushFan(stencilVerts, flattenContour(contour, m, FLATTEN_TOLERANCE));
      }
      addFill(
        fillRule === "evenodd" ? "evenodd" : "nonzero",
        from,
        tint
          ? { paint: solid(tint, opacity), texture: null }
          : fillPaint(shape.style, fill, m, opacity, scene),
      );
    }
    // Yamanın altında yalnızca dolgular yeniden çizilir.
    if (fillsOnly || stroke === null || strokeWidth <= 0) return;

    const brush = shape.style.brush;
    if (brush) {
      const image = brushes.tip(brush.id);
      if (image) {
        const stamps = shapeStamps(shape, scene.frame);
        if (stamps.length === 0) return;
        const entry = tipTexture(image);
        const paint = addPaint({
          color: parseColor(tint ?? stroke),
          kind: brush.settings.tint || tint ? 1 : 0,
          opacity: 1,
        });
        const longest = Math.max(entry.width, entry.height) || 1;
        const kx = entry.width / longest;
        const ky = entry.height / longest;
        const first = stampVerts.length / 8;
        stampVerts.reserve(stamps.length * 8);
        const d = stampVerts.data;
        for (const s of stamps) {
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          const w = s.size * kx;
          const h = s.size * ky;
          d[stampVerts.length++] = m[0] * s.x + m[2] * s.y + m[4];
          d[stampVerts.length++] = m[1] * s.x + m[3] * s.y + m[5];
          d[stampVerts.length++] = (m[0] * cos + m[2] * sin) * w;
          d[stampVerts.length++] = (m[1] * cos + m[3] * sin) * w;
          d[stampVerts.length++] = (m[0] * -sin + m[2] * cos) * h;
          d[stampVerts.length++] = (m[1] * -sin + m[3] * cos) * h;
          d[stampVerts.length++] = opacity * s.opacity;
          d[stampVerts.length++] = paint;
        }
        ops.push({ kind: "stamps", first, count: stamps.length, texture: entry.group });
        return;
      }
    }

    const runs = (shape.strokeContours ?? shape.contours).flatMap(strokeRuns);
    const paint = { paint: solid(tint ?? stroke, opacity), texture: null };
    const plain = runs.filter((c) => !hasVariableWidth(c));
    if (plain.length > 0) {
      const from = stencilVerts.length;
      const tolerance = FLATTEN_TOLERANCE / matrixScale(m);
      for (const contour of plain) {
        strokePolyline(
          stencilVerts,
          flattenInLayer(contour, m, FLATTEN_TOLERANCE),
          contour.closed,
          strokeWidth,
          m,
          tolerance,
        );
      }
      addFill("union", from, paint);
    }
    if (plain.length < runs.length) {
      const from = stencilVerts.length;
      for (const contour of runs) {
        if (plain.includes(contour)) continue;
        for (const polygon of outlineOf(contour, strokeWidth)) {
          pushFan(stencilVerts, transformPolygon(polygon, m));
        }
      }
      addFill("nonzero", from, paint);
    }
  };

  const drawImageLayer = (layer: ResolvedLayer & { kind: "image" }, m: Mat2D, opacity: number) => {
    const entry = imageTexture(layer.src, false);
    if (!entry) return;
    const { width: w, height: h, mesh } = layer;
    if (!mesh) {
      addQuad(m, { x: 0, y: 0, w, h }, opacity, entry.group);
      return;
    }
    const first = imageVerts.length / 5;
    const put = (x: number, y: number, u: number, v: number) =>
      imageVerts.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], u, v, opacity);
    const { cols, rows, points } = mesh;
    const at = (i: number, j: number) => points[j * (cols + 1) + i];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const p00 = at(i, j);
        const p10 = at(i + 1, j);
        const p01 = at(i, j + 1);
        const p11 = at(i + 1, j + 1);
        if (!p00 || !p10 || !p01 || !p11) continue;
        const u0 = i / cols;
        const u1 = (i + 1) / cols;
        const v0 = j / rows;
        const v1 = (j + 1) / rows;
        put(p00.x, p00.y, u0, v0);
        put(p10.x, p10.y, u1, v0);
        put(p01.x, p01.y, u0, v1);
        put(p10.x, p10.y, u1, v0);
        put(p11.x, p11.y, u1, v1);
        put(p01.x, p01.y, u0, v1);
      }
    }
    const count = imageVerts.length / 5 - first;
    if (count > 0) ops.push({ kind: "image", first, count, texture: entry.group });
  };

  /** Metin: Canvas2D ile katman koordinatındaki kutusuna basılır, dokulu dörtgen olarak çizilir. */
  const drawTextLayer = (
    text: TextContent & { readonly reveal: number },
    m: Mat2D,
    alpha: number,
    tint: string | null,
  ) => {
    if (!measure) return;
    const lines = text.content.split("\n");
    const total = lines.reduce((n, l) => n + [...l].length, 0);
    if (Math.round(total * text.reveal) <= 0) return;
    measure.font = textFont(text);
    const widest = Math.max(0, ...lines.map((l) => measure.measureText(l).width));
    const pad = text.size * 0.6;
    const left =
      text.align === "left"
        ? text.x
        : text.align === "center"
          ? text.x - widest / 2
          : text.x - widest;
    const box = {
      x: left - pad,
      y: text.y - pad,
      w: widest + 2 * pad,
      h: lines.length * text.size * text.lineHeight + 2 * pad,
    };
    const made = label(JSON.stringify(["text", text, tint]), box, matrixScale(m), (ctx) =>
      drawText(ctx, text, tint ?? undefined),
    );
    if (made) addQuad(m, made, alpha, made.entry.group);
  };

  const drawNoteLayer = (note: NoteContent, m: Mat2D, alpha: number) => {
    const { width, height } = noteBoxSize(note);
    const pad = note.size;
    const box = { x: note.x - pad, y: note.y - pad, w: width + 2 * pad, h: height + 2 * pad };
    const made = label(JSON.stringify(["note", note]), box, matrixScale(m), (ctx) =>
      drawNote(ctx, note),
    );
    if (made) addQuad(m, made, alpha, made.entry.group);
  };

  /**
   * Parçacık katmanı (v2.24): Canvas2D'deki `drawParticles` ile aynı biçimler (nokta dolu
   * daire, kare kendi açısıyla, çizgi yuvarlak uçlu), her biri bir örnek dörtgen. `tint`: onion
   * skin rengi.
   */
  const drawParticleLayer = (
    layer: ResolvedLayer & { kind: "particles" },
    m: Mat2D,
    opacity: number,
    tint: string | null,
  ) => {
    const kind = PARTICLE_KIND[layer.shape];
    const lin = (x: number, y: number): [number, number] => [
      m[0] * x + m[2] * y,
      m[1] * x + m[3] * y,
    ];
    const scaleOf = matrixScale(m);
    const RAD = Math.PI / 180;
    const first = particleVerts.length / PARTICLE_FLOATS;
    let count = 0;
    particleVerts.reserve(layer.particles.length * PARTICLE_FLOATS);
    const d = particleVerts.data;
    for (const p of layer.particles) {
      const alpha = opacity * p.alpha;
      if (alpha <= 0 || p.size <= 0) continue;
      const color = parseColor(tint ?? p.color);
      let cx = p.x;
      let cy = p.y;
      let u: [number, number];
      let v: [number, number];
      if (kind === 0) {
        const r = p.size / 2;
        u = lin(r, 0);
        v = lin(0, r);
      } else if (kind === 1) {
        const h = p.size / 2;
        const c = Math.cos(p.angle * RAD);
        const s = Math.sin(p.angle * RAD);
        u = lin(h * c, h * s);
        v = lin(-h * s, h * c);
      } else {
        // Çizgi parçacığın arkasına uzanır: (x, y) − yön · uzunluk → (x, y).
        const hx = (Math.cos(p.angle * RAD) * p.length) / 2;
        const hy = (Math.sin(p.angle * RAD) * p.length) / 2;
        cx -= hx;
        cy -= hy;
        u = lin(hx, hy);
        v = [(p.size / 2) * scaleOf, 0];
      }
      d[particleVerts.length++] = m[0] * cx + m[2] * cy + m[4];
      d[particleVerts.length++] = m[1] * cx + m[3] * cy + m[5];
      d[particleVerts.length++] = u[0];
      d[particleVerts.length++] = u[1];
      d[particleVerts.length++] = v[0];
      d[particleVerts.length++] = v[1];
      d[particleVerts.length++] = kind;
      d[particleVerts.length++] = 0;
      d[particleVerts.length++] = color[0];
      d[particleVerts.length++] = color[1];
      d[particleVerts.length++] = color[2];
      d[particleVerts.length++] = color[3] * alpha;
      count++;
    }
    if (count > 0) ops.push({ kind: "particles", first, count });
  };

  /**
   * Sahneyi çizim listesine çevirir: Canvas2D'deki `drawScene`'in birebir karşılığı (aynı sıra,
   * aynı yalıtım kuralları). `tint`: onion skin hayaleti (tek renk, soluk; efektsiz).
   */
  const buildScene = (
    input: ResolvedScene,
    view: Mat2D,
    tint: { readonly color: string; readonly opacity: number } | null,
  ) => {
    const scene = withGuides(input, output || tint !== null);
    const scale = Math.sqrt(Math.abs(view[0] * view[3] - view[1] * view[2])) || 1;
    const tintColor = tint?.color ?? null;
    let alphaBase = 1;
    let tintFactor = tint?.opacity ?? 1;
    let inTrail = false;

    const treeOf = (s: ResolvedScene) => {
      const map = new Map<string | null, ResolvedLayer[]>();
      for (const layer of s.layers) {
        const list = map.get(layer.parentId);
        if (list) list.push(layer);
        else map.set(layer.parentId, [layer]);
      }
      return map;
    };
    let children = treeOf(scene);
    const trailTrees = new Map<number, Map<string | null, ResolvedLayer[]>>();

    const drawLeaf = (layer: ResolvedLayer, fillsOnly: boolean) => {
      if (isContainer(layer)) return;
      const m = multiply(view, layer.matrix);
      const alpha = (layer.opacity / alphaBase) * tintFactor;
      if (layer.kind === "image") {
        drawImageLayer(layer, m, alpha);
        return;
      }
      if (layer.kind === "particles") {
        if (fillsOnly) return;
        if (layer.sprite) {
          // Çizim parçacık (v2.25): her parçacıkta kaynak katmanın şekilleri.
          const { center, size, shapes } = layer.sprite;
          for (const p of layer.particles) {
            if (p.alpha <= 0 || p.size <= 0) continue;
            const pm = multiply(m, particleMatrix(p, center, size));
            for (const shape of shapes)
              drawShape(shape, pm, alpha * p.alpha, scene, false, tintColor);
          }
          return;
        }
        drawParticleLayer(layer, m, alpha, tintColor);
        return;
      }
      if (layer.kind !== "vector") return;
      if (layer.text && !fillsOnly) drawTextLayer(layer.text, m, alpha, tintColor);
      if (layer.note && !output && !fillsOnly && !tint && !inTrail) {
        drawNoteLayer(layer.note, m, alpha);
      }
      for (const shape of layer.shapes) drawShape(shape, m, alpha, scene, fillsOnly, tintColor);
    };

    /** Katmanın (kapsa altındakilerin) dolu alanı şablona (maske ve yama için). */
    const pushArea = (layer: ResolvedLayer) => {
      if (!layer.visible) return;
      if (isContainer(layer)) {
        for (const child of children.get(layer.id) ?? []) pushArea(child);
        return;
      }
      const m = multiply(view, layer.matrix);
      if (layer.kind === "image") {
        const { width: w, height: h } = layer;
        pushFan(
          stencilVerts,
          transformPolygon(
            [
              { x: 0, y: 0 },
              { x: w, y: 0 },
              { x: w, y: h },
              { x: 0, y: h },
            ],
            m,
          ),
        );
        return;
      }
      if (layer.kind !== "vector") return;
      for (const shape of layer.shapes) {
        if (shape.style.fill === null) continue;
        for (const contour of shape.contours) {
          if (contour.closed && contour.points.length > 1) {
            pushFan(stencilVerts, flattenContour(contour, m, FLATTEN_TOLERANCE));
          }
        }
      }
    };
    const area = (layer: ResolvedLayer) => {
      const from = stencilVerts.length;
      pushArea(layer);
      addFill("nonzero", from, {
        paint: addPaint({ color: [1, 1, 1, 1], opacity: 1 }),
        texture: null,
      });
    };

    /** İçerik ayrı çizilir, alanın içinde kalan kısmı (maske/yama) yerine konur. */
    const clipped = (draw: () => void, clip: () => void) => {
      ops.push({ kind: "push" });
      draw();
      ops.push({ kind: "pop" });
      ops.push({ kind: "push" });
      clip();
      ops.push({ kind: "pop" });
      ops.push({
        kind: "composite",
        slot: fxSlot([1, 0, 1, 0], [0, 0, size.width, size.height]),
        mode: 0,
        masked: true,
        blur: null,
        shadow: null,
      });
    };

    const needsIsolation = (layer: ResolvedLayer) =>
      layer.blend !== "normal" ||
      hasColorEffects(layer.effects) ||
      !!layer.effects?.shadow ||
      (layer.effects?.blur ?? 0) > 0 ||
      (isContainer(layer) && layer.opacity / alphaBase < 0.999);

    const isolate = (layer: ResolvedLayer, draw: () => void, fade = 1) => {
      const parentBase = alphaBase;
      const parentTint = tintFactor;
      ops.push({ kind: "push" });
      alphaBase = layer.opacity;
      tintFactor = 1;
      draw();
      alphaBase = parentBase;
      tintFactor = parentTint;
      ops.push({ kind: "pop" });
      const opacity = (layer.opacity / parentBase) * parentTint * fade;
      const effects = layer.effects;
      const shadow = effects?.shadow;
      const shadowColor = shadow ? parseColor(shadow.color) : null;
      // Renk efektleri (v2.24): renklendirme, ton, doygunluk, parlaklık bir geçişte.
      const tintAmount = Math.min(1, effects?.tint?.amount ?? 0);
      const hue = effects?.hue ?? 0;
      const saturation = Math.max(0, effects?.saturation ?? 1);
      const brightness = Math.max(0, effects?.brightness ?? 1);
      const tintColor = effects?.tint && tintAmount > 0 ? parseColor(effects.tint.color) : null;
      const colorSlot =
        tintColor || hue % 360 !== 0 || saturation !== 1 || brightness !== 1
          ? fxSlot(
              [hue, saturation, brightness, tintColor ? tintAmount : 0],
              [0, 0, size.width, size.height],
              tintColor ? [tintColor[0], tintColor[1], tintColor[2], 1] : [0, 0, 0, 0],
            )
          : null;
      const glowEffect = effects?.glow && effects.glow.opacity > 0 ? effects.glow : null;
      const glowColor = glowEffect ? parseColor(glowEffect.color) : null;
      ops.push({
        kind: "composite",
        slot: fxSlot(
          [opacity, BLEND[layer.blend], 0, shadow ? 1 : 0],
          [(shadow?.x ?? 0) * scale, (shadow?.y ?? 0) * scale, size.width, size.height],
          shadowColor
            ? [shadowColor[0], shadowColor[1], shadowColor[2], shadow?.opacity ?? 1]
            : [0, 0, 0, 0],
          glowColor && glowEffect
            ? [glowColor[0], glowColor[1], glowColor[2], Math.min(1, glowEffect.opacity)]
            : [0, 0, 0, 0],
        ),
        color: colorSlot,
        // Canvas2D gölgesi gibi: shadowBlur = b · ölçek, Gauss sapması bunun yarısı.
        glow: glowEffect ? { blur: blurSlots((glowEffect.blur * scale) / 2) } : null,
        mode: BLEND[layer.blend],
        masked: false,
        blur: blurSlots((layer.effects?.blur ?? 0) * scale),
        // Canvas2D gölgesi: shadowBlur = b · ölçek, Gauss sapması bunun yarısı.
        shadow: shadow ? { blur: blurSlots((shadow.blur * scale) / 2) } : null,
      });
    };

    const drawTrails = (layer: ResolvedLayer) => {
      const trails = scene.trails ?? [];
      const depth = Math.min(layer.effects?.motionBlur ?? 0, trails.length);
      const current = children;
      inTrail = true;
      for (let k = depth; k >= 1; k--) {
        const past = trails[k - 1];
        const ghost = past?.layers.find((l) => l.id === layer.id);
        if (!past || !ghost || !ghost.visible || ghost.opacity <= 0) continue;
        let tree = trailTrees.get(k);
        if (!tree) {
          // `scene.trails` taslak düzeltmesini withGuides'tan almış durumda.
          tree = treeOf(past);
          trailTrees.set(k, tree);
        }
        children = tree;
        isolate(ghost, () => drawOne([ghost], ghost, 0, false), 1 - k / (depth + 1));
      }
      children = current;
      inTrail = false;
    };

    const drawList = (list: readonly ResolvedLayer[], fillsOnly: boolean) => {
      list.forEach((layer, index) => {
        if (!layer.visible || layer.opacity <= 0) return;
        if (!fillsOnly && !tint && !inTrail && (layer.effects?.motionBlur ?? 0) > 0) {
          drawTrails(layer);
        }
        if (
          !fillsOnly &&
          !tint &&
          !(layer.kind === "vector" && layer.patch) &&
          needsIsolation(layer)
        ) {
          isolate(layer, () => drawOne(list, layer, index, fillsOnly));
          return;
        }
        drawOne(list, layer, index, fillsOnly);
      });
    };

    function drawOne(
      list: readonly ResolvedLayer[],
      layer: ResolvedLayer,
      index: number,
      fillsOnly: boolean,
    ) {
      if (layer.kind === "vector" && layer.patch) {
        if (fillsOnly) return;
        // Yama alanında alttaki kardeşlerin dolguları çizgisiz yeniden çizilir.
        clipped(
          () => drawList(list.slice(0, index), true),
          () => area({ ...layer, patch: false }),
        );
        return;
      }
      if (!isContainer(layer)) {
        drawLeaf(layer, fillsOnly);
        return;
      }
      const kids = children.get(layer.id) ?? [];
      const [maskLayer, ...rest] = kids;
      if (layer.kind !== "group" || !layer.mask || !maskLayer || !maskLayer.visible) {
        drawList(kids, fillsOnly);
        return;
      }
      // Grup maskesi: en alttaki katmanın dolu alanı diğerlerini kırpar.
      if (layer.mask.show) drawList([maskLayer], fillsOnly);
      clipped(
        () => drawList(rest, fillsOnly),
        () => area(maskLayer),
      );
    }

    drawList(children.get(null) ?? [], false);
  };

  /** Kağıt (editör): gölge, beyaz sayfa ve ince kenar. */
  const buildPaper = (scene: ResolvedScene, view: Mat2D, viewport: Viewport) => {
    const dpr = viewport.pixelRatio;
    if (view[1] !== 0 || view[2] !== 0) {
      // Döndürülmüş görünüm (v2.11): sayfa eğik dörtgen olarak şablonla doldurulur; gölge
      // gölgelendiricisi eksene hizalı kutu bildiğinden gölge çizilmez.
      const fillFrom = stencilVerts.length;
      pushFan(
        stencilVerts,
        transformPolygon(
          [
            { x: 0, y: 0 },
            { x: scene.width, y: 0 },
            { x: scene.width, y: scene.height },
            { x: 0, y: scene.height },
          ],
          view,
        ),
      );
      addFill("nonzero", fillFrom, { paint: solid(theme.paper, 1), texture: null });
      paperBorder(scene, view, viewport);
      return;
    }
    const x0 = view[4];
    const y0 = view[5];
    const x1 = view[0] * scene.width + view[4];
    const y1 = view[3] * scene.height + view[5];
    const sigma = (24 * dpr) / 2;
    const dy = 4 * dpr;
    const shadow = addPaint({
      color: parseColor(theme.paperShadow),
      kind: 4,
      opacity: 1,
      geo: [x0, y0 + dy, x1, y1 + dy],
      sigma,
    });
    ops.push({
      kind: "paint",
      cover: coverQuad(
        {
          minX: x0 - 3 * sigma,
          minY: y0 + dy - 3 * sigma,
          maxX: x1 + 3 * sigma,
          maxY: y1 + dy + 3 * sigma,
        },
        shadow,
        0,
      ),
      texture: null,
    });
    ops.push({
      kind: "paint",
      cover: coverQuad({ minX: x0, minY: y0, maxX: x1, maxY: y1 }, solid(theme.paper, 1), 0),
      texture: null,
    });
    paperBorder(scene, view, viewport);
  };

  /** Sayfanın ince kenarı (bir ekran pikseli). */
  const paperBorder = (scene: ResolvedScene, view: Mat2D, viewport: Viewport) => {
    const from = stencilVerts.length;
    const w = scene.width;
    const h = scene.height;
    strokePolyline(
      stencilVerts,
      [0, 0, w, 0, w, h, 0, h],
      true,
      1 / viewport.zoom,
      view,
      FLATTEN_TOLERANCE,
    );
    addFill("union", from, { paint: solid(theme.paperBorder, 1), texture: null });
  };

  let destroyed = false;

  const renderer: WebGPURenderer = {
    unsupported(_scene, ghosts = []) {
      // Ana hat modundaki onion skin (v2.23) Canvas2D ile çizilir.
      if (ghosts.some((g) => g.outline)) return "onion skin outlines";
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
      frameNumber++;
      brushSources = scene.brushes;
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
      for (const src of staleKeys(lastUse, frameNumber, IMAGE_CACHE_LIMIT)) {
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
