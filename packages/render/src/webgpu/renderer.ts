/// <reference types="@webgpu/types" />
import {
  hasVariableWidth,
  hitTestScene,
  strokeOutline,
  strokeRuns,
  type Contour,
  type ResolvedLayer,
  type ResolvedScene,
  type ResolvedShape,
  type ShapeStyle,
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
import { DEFAULT_CANVAS_THEME, withGuides, type Canvas2DTheme } from "../canvas2d";
import type { Renderer, SceneGhost } from "../renderer";
import type { Viewport } from "../viewport";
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
  unsupportedFeature,
  type Box,
} from "./geometry";
import { COVER, IMAGE, PAINT_FLOATS, STAMP, STENCIL } from "./shaders";

// WebGPU çizicisi (v2.8, ADR 0051). Sahne her karede bir çizim listesine çevrilir ve tek bir
// çizim geçişinde (render pass) çizilir. Dolgular "önce şablon, sonra kaplama" ile (sarım kuralı
// birebir), kenarlar 4× çoklu örnekleme (MSAA) ile yumuşatılır. Fırça damgaları örnekli
// (instanced) dörtgenler, bükülen resimler dokulu üçgenlerdir. Editör yardımcıları bu çizicide
// değil, üstteki Canvas2D tuvalinde çizilir (bkz. hybrid.ts).

const SAMPLES = 4;
const STENCIL_FORMAT: GPUTextureFormat = "stencil8";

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
  /** Bu sahneyi çizemiyorsa nedeni (ör. "layer effects"); çizebiliyorsa `null`. */
  unsupported(scene: ResolvedScene, ghosts?: readonly SceneGhost[]): string | null;
  /** Aygıt kaybolduysa ya da bir hata olduysa `false`. */
  ok(): boolean;
  destroy(): void;
}

/** Tarayıcıda WebGPU var mı (aygıt açılabilir mi ayrıca denenir). */
export function webgpuAvailable(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator && !!navigator.gpu;
}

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
  | { kind: "stamps"; first: number; count: number; texture: GPUBindGroup };

type TextureEntry = { texture: GPUTexture; group: GPUBindGroup; width: number; height: number };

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
    context.configure({ device, format, alphaMode: "premultiplied" });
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
  const stencilLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
  const texturedLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0, layout1] });

  const blend: GPUBlendState = {
    color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
    alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
  };
  const keep: GPUStencilFaceState = { compare: "always", passOp: "keep", failOp: "keep" };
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
  const coverStencil: GPUStencilFaceState = {
    compare: "not-equal",
    passOp: "zero",
    failOp: "keep",
  };
  const cover = coverPipeline(coverStencil);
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
    depthStencil: { format: STENCIL_FORMAT, stencilFront: keep, stencilBack: keep },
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
    depthStencil: { format: STENCIL_FORMAT, stencilFront: keep, stencilBack: keep },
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

  /** Görüntüyü küçülen kopyalarıyla (mipmap) dokuya yükler; küçük basılan fırçalar kırpışmasın. */
  const upload = (
    source: ImageBitmap | OffscreenCanvas | HTMLCanvasElement,
    repeat: boolean,
  ): TextureEntry => {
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
    let previous: ImageBitmap | OffscreenCanvas | HTMLCanvasElement = source;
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
  const bitmapOf = (src: string): ImageBitmap | null => {
    const hit = images.get(src);
    if (hit instanceof ImageBitmap) return hit;
    if (hit === undefined) void load(src);
    return null;
  };
  const repeatTextures = new Map<string, TextureEntry>();
  const clampTextures = new Map<string, TextureEntry>();
  const imageTexture = (src: string, repeat: boolean): TextureEntry | null => {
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
    const entry = upload(image as ImageBitmap | OffscreenCanvas | HTMLCanvasElement, false);
    tipTextures.set(image, entry);
    return entry;
  };

  // --- Kare başına tamponlar ---
  const stencilVerts = new FloatList(1 << 16);
  const coverVerts = new FloatList(1 << 12);
  const imageVerts = new FloatList(1 << 12);
  const stampVerts = new FloatList(1 << 14);
  const paints = new FloatList(1 << 12);
  const stops = new FloatList(256);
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

  let msaa: GPUTexture | null = null;
  let stencil: GPUTexture | null = null;
  const attachments = (width: number, height: number) => {
    if (msaa && msaa.width === width && msaa.height === height && stencil) return { msaa, stencil };
    msaa?.destroy();
    stencil?.destroy();
    msaa = device.createTexture({
      size: [width, height],
      format,
      sampleCount: SAMPLES,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    stencil = device.createTexture({
      size: [width, height],
      format: STENCIL_FORMAT,
      sampleCount: SAMPLES,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    return { msaa, stencil };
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
    const size = values.size ?? [1, 1];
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
      size[0],
      size[1],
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

  // --- Sahneden çizim listesine ---
  const outlineCache = new WeakMap<Contour, { width: number; polygons: Vec2[][] }>();
  const outlineOf = (contour: Contour, width: number) => {
    const hit = outlineCache.get(contour);
    if (hit && hit.width === width) return hit.polygons;
    const polygons = strokeOutline(contour, width);
    outlineCache.set(contour, { width, polygons });
    return polygons;
  };

  const drawShape = (shape: ResolvedShape, m: Mat2D, opacity: number, scene: ResolvedScene) => {
    const { fill, stroke, strokeWidth, fillRule } = shape.style;
    const closed = shape.contours.filter((c) => c.closed && c.points.length > 1);
    if (fill !== null && closed.length > 0) {
      const from = stencilVerts.length;
      for (const contour of closed)
        pushFan(stencilVerts, flattenContour(contour, m, FLATTEN_TOLERANCE));
      addFill(
        fillRule === "evenodd" ? "evenodd" : "nonzero",
        from,
        fillPaint(shape.style, fill, m, opacity, scene),
      );
    }
    if (stroke === null || strokeWidth <= 0) return;

    const brush = shape.style.brush;
    if (brush) {
      const image = brushes.tip(brush.id);
      if (image) {
        const stamps = shapeStamps(shape, scene.frame);
        if (stamps.length === 0) return;
        const entry = tipTexture(image);
        const paint = addPaint({
          color: parseColor(stroke),
          kind: brush.settings.tint ? 1 : 0,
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
    const paint = { paint: solid(stroke, opacity), texture: null };
    const plain = runs.filter((c) => !hasVariableWidth(c));
    if (plain.length > 0) {
      const from = stencilVerts.length;
      for (const contour of plain) {
        strokePolyline(
          stencilVerts,
          flattenInLayer(contour, m, FLATTEN_TOLERANCE),
          contour.closed,
          strokeWidth,
          m,
          FLATTEN_TOLERANCE / matrixScale(m),
        );
      }
      addFill("union", from, paint);
    }
    if (plain.length < runs.length) {
      const from = stencilVerts.length;
      for (const contour of runs) {
        if (plain.includes(contour)) continue;
        for (const polygon of outlineOf(contour, strokeWidth))
          pushFan(stencilVerts, transformPolygon(polygon, m));
      }
      addFill("nonzero", from, paint);
    }
  };

  const drawImageLayer = (layer: ResolvedLayer & { kind: "image" }, m: Mat2D, opacity: number) => {
    const entry = imageTexture(layer.src, false);
    if (!entry) return;
    const first = imageVerts.length / 5;
    const put = (x: number, y: number, u: number, v: number) =>
      imageVerts.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], u, v, opacity);
    const { width: w, height: h, mesh } = layer;
    if (!mesh) {
      put(0, 0, 0, 0);
      put(w, 0, 1, 0);
      put(0, h, 0, 1);
      put(w, 0, 1, 0);
      put(w, h, 1, 1);
      put(0, h, 0, 1);
    } else {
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
    }
    const count = imageVerts.length / 5 - first;
    if (count > 0) ops.push({ kind: "image", first, count, texture: entry.group });
  };

  const isContainer = (layer: ResolvedLayer) =>
    layer.kind === "group" ||
    layer.kind === "bone" ||
    layer.kind === "switch" ||
    layer.kind === "warp";

  const buildScene = (input: ResolvedScene, view: Mat2D) => {
    const scene = withGuides(input, output);
    const children = new Map<string | null, ResolvedLayer[]>();
    for (const layer of scene.layers) {
      const list = children.get(layer.parentId);
      if (list) list.push(layer);
      else children.set(layer.parentId, [layer]);
    }
    const visit = (list: readonly ResolvedLayer[]) => {
      for (const layer of list) {
        if (!layer.visible || layer.opacity <= 0) continue;
        if (isContainer(layer)) {
          visit(children.get(layer.id) ?? []);
          continue;
        }
        const m = multiply(view, layer.matrix);
        if (layer.kind === "image") drawImageLayer(layer, m, layer.opacity);
        else if (layer.kind === "vector")
          for (const shape of layer.shapes) drawShape(shape, m, layer.opacity, scene);
      }
    };
    visit(children.get(null) ?? []);
  };

  /** Kağıt (editör): gölge, beyaz sayfa ve ince kenar. */
  const buildPaper = (scene: ResolvedScene, view: Mat2D, viewport: Viewport) => {
    const dpr = viewport.pixelRatio;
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
    unsupported(scene, ghosts = []) {
      return unsupportedFeature(scene, { editor: !output, ghosts: ghosts.length });
    },

    ok: () => healthy && !destroyed,

    render(scene, viewport) {
      if (!healthy || destroyed) return;
      const width = canvas.width;
      const height = canvas.height;
      if (width === 0 || height === 0) return;
      claim();
      brushSources = scene.brushes;
      const { pixelRatio: dpr, zoom, panX, panY } = viewport;
      const view: Mat2D = [dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY];

      stencilVerts.reset();
      coverVerts.reset();
      imageVerts.reset();
      stampVerts.reset();
      paints.reset();
      stops.reset();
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
      buildScene(scene, view);

      // Boş tamponlar bağlanamaz: en az bir kayıt.
      if (paints.length === 0) addPaint({ opacity: 0 });
      if (stops.length === 0) stops.push(0, 0, 0, 0, 0, 0, 0, 0);

      device.queue.writeBuffer(viewBuffer, 0, new Float32Array([width, height, 0, 0]));
      const paintBuffer = writeList("paints", GPUBufferUsage.STORAGE, paints);
      const stopBuffer = writeList("stops", GPUBufferUsage.STORAGE, stops);
      const stencilBuffer = writeList("stencil", GPUBufferUsage.VERTEX, stencilVerts);
      const coverBuffer = writeList("cover", GPUBufferUsage.VERTEX, coverVerts);
      const imageBuffer = writeList("image", GPUBufferUsage.VERTEX, imageVerts);
      const stampBuffer = writeList("stamp", GPUBufferUsage.VERTEX, stampVerts);
      const group0 = device.createBindGroup({
        layout: layout0,
        entries: [
          { binding: 0, resource: { buffer: viewBuffer } },
          { binding: 1, resource: { buffer: paintBuffer } },
          { binding: 2, resource: { buffer: stopBuffer } },
        ],
      });

      const target = attachments(width, height);
      const workspace = output ? ([0, 0, 0, 0] as const) : parseColor(theme.workspace);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: target.msaa.createView(),
            resolveTarget: context.getCurrentTexture().createView(),
            clearValue: {
              r: workspace[0] * workspace[3],
              g: workspace[1] * workspace[3],
              b: workspace[2] * workspace[3],
              a: workspace[3],
            },
            loadOp: "clear",
            storeOp: "discard",
          },
        ],
        depthStencilAttachment: {
          view: target.stencil.createView(),
          stencilClearValue: 0,
          stencilLoadOp: "clear",
          stencilStoreOp: "discard",
        },
      });
      pass.setBindGroup(0, group0);
      pass.setStencilReference(0);
      if (output) {
        // Çıktıda doküman alanının dışı kırpılır.
        const sx = Math.max(0, Math.floor(view[4]));
        const sy = Math.max(0, Math.floor(view[5]));
        const ex = Math.min(width, Math.ceil(view[0] * scene.width + view[4]));
        const ey = Math.min(height, Math.ceil(view[3] * scene.height + view[5]));
        if (ex <= sx || ey <= sy) {
          pass.end();
          device.queue.submit([encoder.finish()]);
          return;
        }
        pass.setScissorRect(sx, sy, ex - sx, ey - sy);
      }

      let current: GPURenderPipeline | null = null;
      const use = (pipeline: GPURenderPipeline, vertex: GPUBuffer) => {
        if (current !== pipeline) {
          pass.setPipeline(pipeline);
          current = pipeline;
        }
        pass.setVertexBuffer(0, vertex);
      };
      for (const op of ops) {
        if (op.kind === "fill") {
          use(stencilPipelines[op.pipeline], stencilBuffer);
          pass.draw(op.count, 1, op.first);
          use(cover, coverBuffer);
          pass.setBindGroup(1, op.texture ?? dummyGroup);
          pass.draw(6, 1, op.cover);
        } else if (op.kind === "paint") {
          use(paintDirect, coverBuffer);
          pass.setBindGroup(1, op.texture ?? dummyGroup);
          pass.draw(6, 1, op.cover);
        } else if (op.kind === "image") {
          use(imagePipeline, imageBuffer);
          pass.setBindGroup(1, op.texture);
          pass.draw(op.count, 1, op.first);
        } else {
          use(stampPipeline, stampBuffer);
          pass.setBindGroup(1, op.texture);
          pass.draw(6, op.count, 0, op.first);
        }
      }
      pass.end();
      device.queue.submit([encoder.finish()]);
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
      msaa?.destroy();
      stencil?.destroy();
      if (owners.get(canvas) === self) {
        context.unconfigure();
        owners.delete(canvas);
      }
      device.destroy();
    },
  };
  return renderer;
}
