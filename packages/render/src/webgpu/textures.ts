// WebGPU çizicisinin dokuları (renderer.ts'ten ayrıldı): resimlerin yüklenmesi ve küçülen
// kopyaları (mipmap), fırça uçları, metin ve not görüntüleri. Kareler arası durum (`state`) çizicinin
// `render()`'ı ile paylaşılır.

import { freshImage } from "../fresh-images";
import { createBrushImages, type BrushImage } from "../brushes";
import { createGrainImages } from "../grain";

/** Metin/not görüntülerinin önbelleği (her biri bir doku). */
export const MAX_LABELS = 96;

/** Yüklenmiş doku ve bağlaması. */
export type TextureEntry = {
  texture: GPUTexture;
  group: GPUBindGroup;
  width: number;
  height: number;
};

/** Metin ya da not görüntüsü: katman koordinatındaki kutu ve onu kaplayan doku. */
export interface Label {
  entry: TextureEntry;
  x: number;
  y: number;
  w: number;
  h: number;
  used: number;
}

export function createTextures(
  device: GPUDevice,
  layout1: GPUBindGroupLayout,
  onImageLoad: (() => void) | undefined,
) {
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
          onImageLoad?.();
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
    lastUse.set(src, state.frame);
    const hit = images.get(src);
    if (hit instanceof ImageBitmap) return hit;
    if (hit === undefined) void load(src);
    return hit === "failed" ? null : freshImage(src);
  };
  const repeatTextures = new Map<string, TextureEntry>();
  const clampTextures = new Map<string, TextureEntry>();
  const imageTexture = (src: string, repeat: boolean): TextureEntry | null => {
    lastUse.set(src, state.frame);
    const store = repeat ? repeatTextures : clampTextures;
    const hit = store.get(src);
    if (hit) return hit;
    const bitmap = bitmapOf(src);
    if (!bitmap) return null;
    const entry = upload(bitmap, repeat);
    store.set(src, entry);
    return entry;
  };

  /** Kareler arası durum: çizicinin `render()`'ı günceller (kare sayacı, fırça kaynakları). */
  const state = {
    frame: 0,
    brushSources: new Map() as ReadonlyMap<string, string>,
    /** Dokümanın doku resimleri (fırça dokusu, v2.26). */
    textureSources: new Map() as ReadonlyMap<string, string>,
  };
  const brushes = createBrushImages((id) => {
    const src = state.brushSources.get(id);
    return src ? bitmapOf(src) : null;
  });
  // Fırça dokusu (v2.26): yerleşikler üretilir, dokümanın dokuları resim gibi yüklenir.
  const grains = createGrainImages((id) => {
    const src = state.textureSources.get(id);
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
  const labels = new Map<string, Label>();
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
      hit.used = state.frame;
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
    const made: Label = { entry: upload(surface, false), ...box, used: state.frame };
    labels.set(full, made);
    if (labels.size > MAX_LABELS) {
      // Bu ve önceki karede kullanılmayanlar atılır (dokuları serbest kalır).
      for (const [k2, l] of labels) {
        if (l.used < state.frame - 1) {
          l.entry.texture.destroy();
          labels.delete(k2);
        }
      }
    }
    return made;
  };
  return {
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
    grains,
    tipTexture,
    labels,
    measure,
    label,
  };
}
