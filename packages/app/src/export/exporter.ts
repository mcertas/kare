import { evaluate, type KareDocument } from "@kare/core";
import { serializeJson } from "@kare/io";
import { createCanvas2DRenderer } from "@kare/render";
import { zipSync, type Zippable } from "fflate";
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from "mp4-muxer";
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from "webm-muxer";
import { encodePng } from "./png";

export type ExportFormat = "png" | "gif" | "webm" | "mp4" | "json";

export interface ExportFormatInfo {
  readonly id: ExportFormat;
  readonly label: string;
  readonly extension: string;
  /** Bu tarayıcıda kullanılabilir mi? */
  readonly supported: () => boolean;
}

const hasVideoEncoder = () => typeof VideoEncoder !== "undefined";

export const EXPORT_FORMATS: readonly ExportFormatInfo[] = [
  { id: "mp4", label: "Video (MP4, H.264)", extension: "mp4", supported: hasVideoEncoder },
  { id: "webm", label: "Video (WebM, VP9)", extension: "webm", supported: hasVideoEncoder },
  { id: "gif", label: "GIF", extension: "gif", supported: () => true },
  { id: "png", label: "PNG dizisi (.zip)", extension: "zip", supported: () => true },
  { id: "json", label: "Proje (.json)", extension: "json", supported: () => true },
];

export interface ExportOptions {
  readonly format: ExportFormat;
  /** Doküman boyutuna göre ölçek (0.25–1). */
  readonly scale: number;
  /** Yalnızca PNG: saydam zemin. */
  readonly transparent: boolean;
  readonly onProgress: (done: number, total: number) => void;
  readonly signal: AbortSignal;
}

export interface ExportResult {
  readonly blob: Blob;
  readonly name: string;
  /** Çıktıya yazılan kare sayısı (videoda kodlanan kare sayısı). */
  readonly frames: number;
}

/** Dokümanı belirli ölçekte, kare kare çizen tuval. */
function createFrameRenderer(doc: KareDocument, scale: number, background: string | null) {
  // Video kodlayıcıları çift boyut ister.
  const width = Math.max(2, Math.round((doc.meta.width * scale) / 2) * 2);
  const height = Math.max(2, Math.round((doc.meta.height * scale) / 2) * 2);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Çizim bağlamı oluşturulamadı");
  const renderer = createCanvas2DRenderer(ctx, { mode: "output", background });
  const viewport = {
    width,
    height,
    pixelRatio: 1,
    panX: 0,
    panY: 0,
    zoom: width / doc.meta.width,
  };
  return {
    width,
    height,
    canvas,
    ctx,
    async render(frame: number) {
      const scene = evaluate(doc, frame);
      await renderer.prepare(scene);
      renderer.render(scene, viewport);
    },
  };
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("İptal edildi", "AbortError");
}

/** Arayüz donmasın diye ara ara olay döngüsüne dön. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

async function exportPng(doc: KareDocument, options: ExportOptions): Promise<Blob> {
  const { duration } = doc.meta;
  const renderer = createFrameRenderer(doc, options.scale, options.transparent ? null : "#ffffff");
  const files: Zippable = {};
  const digits = String(duration - 1).length;
  for (let frame = 0; frame < duration; frame++) {
    throwIfAborted(options.signal);
    await renderer.render(frame);
    const { data } = renderer.ctx.getImageData(0, 0, renderer.width, renderer.height);
    files[`kare_${String(frame).padStart(Math.max(4, digits), "0")}.png`] = [
      encodePng(data, renderer.width, renderer.height),
      { level: 0 },
    ];
    options.onProgress(frame + 1, duration);
    if (frame % 4 === 3) await breathe();
  }
  return new Blob([zipSync(files)], { type: "application/zip" });
}

async function exportGif(doc: KareDocument, options: ExportOptions): Promise<Blob> {
  const { duration, fps } = doc.meta;
  const renderer = createFrameRenderer(doc, options.scale, "#ffffff");
  const gif = GIFEncoder();
  // GIF süreleri 10 ms adımlıdır; ör. 24 FPS (41,7 ms) 40 ms olarak yazılır.
  const delay = Math.round(1000 / fps / 10) * 10;
  for (let frame = 0; frame < duration; frame++) {
    throwIfAborted(options.signal);
    await renderer.render(frame);
    const { data } = renderer.ctx.getImageData(0, 0, renderer.width, renderer.height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), renderer.width, renderer.height, {
      palette,
      delay,
      repeat: 0,
    });
    options.onProgress(frame + 1, duration);
    if (frame % 4 === 3) await breathe();
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: "image/gif" });
}

const MP4_CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"];
const WEBM_CODECS: [codec: string, muxerCodec: "V_VP9" | "V_VP8"][] = [
  ["vp09.00.10.08", "V_VP9"],
  ["vp8", "V_VP8"],
];

async function supportedConfig(
  codecs: readonly string[],
  base: Omit<VideoEncoderConfig, "codec">,
): Promise<VideoEncoderConfig | null> {
  for (const codec of codecs) {
    const config = { ...base, codec };
    const { supported } = await VideoEncoder.isConfigSupported(config);
    if (supported) return config;
  }
  return null;
}

/**
 * WebCodecs ile kare kare kodlar. Zaman damgaları kare numarasından hesaplanır; böylece
 * videodaki kare sayısı ve süresi editördeki ile birebir aynıdır.
 */
async function encodeVideo(
  doc: KareDocument,
  options: ExportOptions,
  format: "mp4" | "webm",
): Promise<{ blob: Blob; frames: number }> {
  const { duration, fps } = doc.meta;
  const renderer = createFrameRenderer(doc, options.scale, "#ffffff");
  const { width, height } = renderer;
  const base = {
    width,
    height,
    framerate: fps,
    bitrate: Math.round(width * height * fps * 0.12),
  };

  let muxer: Mp4Muxer<Mp4Target> | WebmMuxer<WebmTarget>;
  let config: VideoEncoderConfig | null;
  if (format === "mp4") {
    config = await supportedConfig(MP4_CODECS, { ...base, avc: { format: "avc" } });
    muxer = new Mp4Muxer({
      target: new Mp4Target(),
      video: { codec: "avc", width, height, frameRate: fps },
      fastStart: "in-memory",
    });
  } else {
    config = null;
    let muxerCodec: "V_VP9" | "V_VP8" = "V_VP9";
    for (const [codec, mc] of WEBM_CODECS) {
      config = await supportedConfig([codec], base);
      muxerCodec = mc;
      if (config) break;
    }
    muxer = new WebmMuxer({
      target: new WebmTarget(),
      video: { codec: muxerCodec, width, height, frameRate: fps },
    });
  }
  if (!config) {
    throw new Error(
      `Bu tarayıcı ${format.toUpperCase()} kodlamayı desteklemiyor. Başka bir biçim deneyin.`,
    );
  }

  let encoded = 0;
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
      encoded++;
    },
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure(config);

  const frameDuration = 1_000_000 / fps;
  try {
    for (let frame = 0; frame < duration; frame++) {
      throwIfAborted(options.signal);
      if (failure) throw failure;
      await renderer.render(frame);
      const videoFrame = new VideoFrame(renderer.canvas, {
        timestamp: Math.round(frame * frameDuration),
        duration: Math.round(frameDuration),
      });
      // İki saniyede bir anahtar kare: videoda ileri-geri atlama hızlı olsun.
      encoder.encode(videoFrame, { keyFrame: frame % (fps * 2) === 0 });
      videoFrame.close();
      options.onProgress(frame + 1, duration);
      // Kodlayıcı kuyruğu dolmasın.
      while (encoder.encodeQueueSize > 8) await breathe();
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  muxer.finalize();
  const type = format === "mp4" ? "video/mp4" : "video/webm";
  return { blob: new Blob([muxer.target.buffer], { type }), frames: encoded };
}

function fileBaseName(doc: KareDocument): string {
  return (doc.meta.name.trim() || "Adsız").replace(/[\\/:*?"<>|]/g, "_");
}

export async function exportDocument(
  doc: KareDocument,
  options: ExportOptions,
): Promise<ExportResult> {
  const info = EXPORT_FORMATS.find((f) => f.id === options.format);
  if (!info) throw new Error(`Bilinmeyen biçim: ${options.format}`);
  const name = `${fileBaseName(doc)}.${info.extension}`;
  const frames = doc.meta.duration;

  switch (options.format) {
    case "json":
      return {
        blob: new Blob([serializeJson(doc)], { type: "application/json" }),
        name,
        frames: 0,
      };
    case "png":
      return { blob: await exportPng(doc, options), name: `${fileBaseName(doc)}-png.zip`, frames };
    case "gif":
      return { blob: await exportGif(doc, options), name, frames };
    case "mp4":
    case "webm": {
      const video = await encodeVideo(doc, options, options.format);
      return { blob: video.blob, name, frames: video.frames };
    }
  }
}
