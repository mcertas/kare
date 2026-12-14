import {
  FIRST_FRAME,
  lastFrame,
  playedFrameCount,
  sceneTimeline,
  evaluate,
  withComp,
  type AudioTrack,
  type Id,
  type KareDocument,
  findLayer,
  isSkinnable,
  withActiveSkin,
} from "@kare/core";
import { serializeJson } from "@kare/io";
import { createCanvas2DRenderer, createScratchCanvas, scratchContext } from "@kare/render";
import { strToU8, zipSync, type Zippable } from "fflate";
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from "mp4-muxer";
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from "webm-muxer";
import { audioEngine } from "../audio/engine";
import { encodePng } from "./png";
import { sheetJson, sheetLayout, MAX_SHEET_SIZE } from "./spritesheet";
import { exportFrames } from "./frames";
import { msg } from "../i18n";

export { exportFrames };

export type ExportFormat = "png" | "sheet" | "gif" | "webm" | "mp4" | "html" | "lottie" | "json";

export interface ExportFormatInfo {
  readonly id: ExportFormat;
  readonly label: string;
  readonly extension: string;
  /** Bu tarayıcıda kullanılabilir mi? */
  readonly supported: () => boolean;
}

const hasVideoEncoder = () => typeof VideoEncoder !== "undefined";

export const EXPORT_FORMATS: readonly ExportFormatInfo[] = [
  { id: "mp4", label: msg("Video (MP4, H.264)"), extension: "mp4", supported: hasVideoEncoder },
  { id: "webm", label: msg("Video (WebM)"), extension: "webm", supported: hasVideoEncoder },
  { id: "gif", label: "GIF", extension: "gif", supported: () => true },
  { id: "png", label: msg("PNG sequence (.zip)"), extension: "zip", supported: () => true },
  {
    id: "sheet",
    label: msg("Sprite sheet for games (.png + .json)"),
    extension: "zip",
    supported: () => true,
  },
  {
    id: "html",
    label: msg("Web page (.html, with player)"),
    extension: "html",
    supported: () => true,
  },
  { id: "lottie", label: msg("Lottie (.json)"), extension: "json", supported: () => true },
  { id: "json", label: msg("Project (.json)"), extension: "json", supported: () => true },
];

export interface ExportOptions {
  readonly format: ExportFormat;
  /** Doküman boyutuna göre ölçek (0.25–1). */
  readonly scale: number;
  /** Yalnızca PNG: saydam zemin. */
  readonly transparent: boolean;
  /**
   * Katman düzeni (v1.9): verilirse yalnızca düzendeki katmanlar çizilir ve düzenin adı dosya
   * adına eklenir. Proje (.json) dışa aktarmasını etkilemez.
   */
  readonly comp?: Id | null;
  /**
   * Kostüm (v2.12): verilirse o katmanda bu kostüm giyilmiş olarak çizilir ve kostümün adı
   * dosya adına eklenir.
   */
  readonly skin?: { readonly layerId: Id; readonly skinId: Id } | null;
  /**
   * Kare aralığı (v1.13; ikisi de dahil, 0'dan). Yoksa bütün animasyon. Dokümanın dışına
   * taşan değerler sınırlara çekilir.
   */
  readonly range?: { readonly from: number; readonly to: number } | null;
  /**
   * Sahneler (v2.0): `all` bütün sahneleri sırayla tek dosyaya (PNG, GIF, video); kare aralığı
   * ve katman düzeni o zaman kullanılmaz. Yoksa etkin sahne.
   */
  readonly scenes?: "current" | "all";
  readonly onProgress: (done: number, total: number) => void;
  readonly signal: AbortSignal;
}

export interface ExportResult {
  readonly blob: Blob;
  readonly name: string;
  /** Çıktıya yazılan kare sayısı (videoda kodlanan kare sayısı). */
  readonly frames: number;
  /**
   * Videoda ses: `included` eklendi, `none` dokümanda çalınacak ses yok, `unsupported` bu
   * tarayıcı ses kodlayamıyor (video sessiz). Video dışı biçimlerde `none`.
   */
  readonly audio: "included" | "none" | "unsupported";
  /** Çıktıya giremeyenler (ör. Lottie'de resim katmanları); kullanıcıya gösterilir. */
  readonly warnings?: readonly string[];
}

/** Dışa aktarılacak bir kare: hangi sahnenin dokümanı, hangi karesi ve dosyadaki numarası. */
export interface FrameEntry {
  readonly doc: KareDocument;
  readonly frame: number;
  readonly label: number;
}

/** Dışa aktarılacak kareler sırayla ve onlarla çalınacak ses. */
export interface Sequence {
  readonly entries: readonly FrameEntry[];
  readonly audio: readonly AudioTrack[];
  /** Sesin başladığı kare (kare aralığında aralığın başı). */
  readonly audioFrom: number;
}

/** Etkin sahnenin (aralıktaki) kareleri. */
function sceneSequence(doc: KareDocument, range: ExportOptions["range"]): Sequence {
  const frames = exportFrames(doc.meta.duration, range);
  return {
    entries: frames.map((frame) => ({ doc, frame, label: frame })),
    audio: doc.audio,
    audioFrom: frames[0] ?? 0,
  };
}

/** Bütün sahneler art arda; her sahnenin sesi kendi başlangıç karesine kaydırılır. */
export function allScenesSequence(source: KareDocument): Sequence {
  // Oynatıcıyla aynı zincir: sıra ve ses kaydırması tek yerde.
  const timeline = sceneTimeline(source);
  // Her sahnenin 1..süre kareleri (kurulum karesi yok); etiket zincirdeki sıra.
  const entries = timeline.scenes.flatMap(({ doc, start }) =>
    exportFrames(doc.meta.duration).map((frame) => ({
      doc,
      frame,
      label: start + frame - FIRST_FRAME,
    })),
  );
  return { entries, audio: timeline.audio, audioFrom: 0 };
}

/** Dokümanı belirli ölçekte, kare kare çizen tuval. */
function createFrameRenderer(doc: KareDocument, scale: number, background: string | null) {
  // Video kodlayıcıları çift boyut ister.
  const width = Math.max(2, Math.round((doc.meta.width * scale) / 2) * 2);
  const height = Math.max(2, Math.round((doc.meta.height * scale) / 2) * 2);
  const canvas = createScratchCanvas(width, height);
  const ctx = canvas && scratchContext(canvas, { willReadFrequently: true });
  if (!canvas || !ctx) throw new Error("Couldn't create a drawing context");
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
    async render(entry: FrameEntry) {
      const scene = evaluate(entry.doc, entry.frame);
      await renderer.prepare(scene);
      renderer.render(scene, viewport);
    },
  };
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
}

/** Arayüz donmasın diye ara ara olay döngüsüne dön. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

async function exportPng(
  doc: KareDocument,
  options: ExportOptions,
  sequence: Sequence,
): Promise<Blob> {
  const frames = sequence.entries;
  const renderer = createFrameRenderer(doc, options.scale, options.transparent ? null : "#ffffff");
  const files: Zippable = {};
  const last = frames.at(-1)?.label ?? 0;
  const digits = String(Math.max(lastFrame(doc.meta), last)).length;
  // Dosya adları gerçek kare numarasıyla (aralığın 10. karesi kare_0010.png).
  for (const [i, entry] of frames.entries()) {
    throwIfAborted(options.signal);
    await renderer.render(entry);
    const frame = entry.label;
    const { data } = renderer.ctx.getImageData(0, 0, renderer.width, renderer.height);
    files[`kare_${String(frame).padStart(Math.max(4, digits), "0")}.png`] = [
      encodePng(data, renderer.width, renderer.height),
      { level: 0 },
    ];
    options.onProgress(i + 1, frames.length);
    if (i % 4 === 3) await breathe();
  }
  return new Blob([zipSync(files)], { type: "application/zip" });
}

/**
 * Sprite sheet (v2.14): bütün kareler tek bir saydam PNG'de ızgara hâlinde ve yanında oyun
 * motorlarının okuduğu JSON (klipler ve olaylar işaretçilerden), bir .zip içinde.
 */
async function exportSpriteSheet(
  doc: KareDocument,
  options: ExportOptions,
  sequence: Sequence,
  base: string,
): Promise<Blob> {
  const frames = sequence.entries;
  const renderer = createFrameRenderer(doc, options.scale, options.transparent ? null : "#ffffff");
  const layout = sheetLayout(frames.length, renderer.width, renderer.height);
  if (!layout) {
    throw new Error(
      `The sheet would be larger than ${MAX_SHEET_SIZE} × ${MAX_SHEET_SIZE} px. Choose a smaller size or fewer frames.`,
    );
  }
  const sheet = createScratchCanvas(layout.width, layout.height);
  const ctx = sheet && scratchContext(sheet, { willReadFrequently: true });
  if (!sheet || !ctx) throw new Error("Couldn't create a drawing context");
  for (const [i, entry] of frames.entries()) {
    throwIfAborted(options.signal);
    await renderer.render(entry);
    const cell = layout.cells[i];
    if (cell) ctx.drawImage(renderer.canvas, cell.x, cell.y);
    options.onProgress(i + 1, frames.length);
    if (i % 4 === 3) await breathe();
  }
  const { data } = ctx.getImageData(0, 0, layout.width, layout.height);
  const image = `${base}.png`;
  const json = sheetJson(
    doc,
    layout,
    frames.map((e) => e.frame),
    { w: renderer.width, h: renderer.height },
    image,
    __APP_VERSION__,
    options.scale,
  );
  const files: Zippable = {
    [image]: [encodePng(data, layout.width, layout.height), { level: 0 }],
    [`${base}.json`]: strToU8(JSON.stringify(json, null, 2)),
  };
  return new Blob([zipSync(files)], { type: "application/zip" });
}

async function exportGif(
  doc: KareDocument,
  options: ExportOptions,
  sequence: Sequence,
): Promise<Blob> {
  const { fps } = doc.meta;
  const renderer = createFrameRenderer(doc, options.scale, "#ffffff");
  const gif = GIFEncoder();
  // GIF süreleri 10 ms adımlıdır; ör. 24 FPS (41,7 ms) 40 ms olarak yazılır.
  const delay = Math.round(1000 / fps / 10) * 10;
  const frames = sequence.entries;
  for (const [i, entry] of frames.entries()) {
    throwIfAborted(options.signal);
    await renderer.render(entry);
    const { data } = renderer.ctx.getImageData(0, 0, renderer.width, renderer.height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), renderer.width, renderer.height, {
      palette,
      delay,
      repeat: 0,
    });
    options.onProgress(i + 1, frames.length);
    if (i % 4 === 3) await breathe();
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: "image/gif" });
}

/** Kodlanmış ses: muxer'a verilecek parçalar ve iz ayarları. */
interface EncodedAudio {
  readonly chunks: { chunk: EncodedAudioChunk; meta: EncodedAudioChunkMetadata | undefined }[];
  readonly codec: "aac" | "opus";
  readonly sampleRate: number;
  readonly numberOfChannels: number;
}

/** WebCodecs ses kodlayıcısının kodu → muxer'daki adı. MP4'te önce AAC, WebM'de Opus. */
const AUDIO_CODECS: Record<"mp4" | "webm", readonly [string, "aac" | "opus"][]> = {
  mp4: [
    ["mp4a.40.2", "aac"],
    ["opus", "opus"],
  ],
  webm: [["opus", "opus"]],
};

/** Saniyenin onda biri kadar örnekle kodlanır. */
const AUDIO_BLOCK_SECONDS = 0.1;

/**
 * Karışmış sesi kodlar. Tarayıcı istenen kodekleri desteklemiyorsa `null` (video sessiz kalır).
 */
async function encodeAudio(
  buffer: AudioBuffer,
  format: "mp4" | "webm",
  signal: AbortSignal,
): Promise<EncodedAudio | null> {
  if (typeof AudioEncoder === "undefined") return null;
  const { sampleRate, numberOfChannels } = buffer;
  let chosen: { config: AudioEncoderConfig; codec: "aac" | "opus" } | null = null;
  for (const [codec, muxerCodec] of AUDIO_CODECS[format]) {
    const config = { codec, sampleRate, numberOfChannels, bitrate: 128_000 };
    const { supported } = await AudioEncoder.isConfigSupported(config);
    if (supported) {
      chosen = { config, codec: muxerCodec };
      break;
    }
  }
  if (!chosen) return null;

  const chunks: EncodedAudio["chunks"] = [];
  let failure: unknown = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => chunks.push({ chunk, meta }),
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure(chosen.config);
  const block = Math.round(sampleRate * AUDIO_BLOCK_SECONDS);
  const planes = Array.from({ length: numberOfChannels }, (_, c) => buffer.getChannelData(c));
  try {
    for (let offset = 0; offset < buffer.length; offset += block) {
      throwIfAborted(signal);
      if (failure) throw failure;
      const frames = Math.min(block, buffer.length - offset);
      // Düzlemsel (planar) biçim: kanallar art arda.
      const data = new Float32Array(frames * numberOfChannels);
      planes.forEach((plane, c) => data.set(plane.subarray(offset, offset + frames), c * frames));
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate,
        numberOfFrames: frames,
        numberOfChannels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data,
      });
      encoder.encode(audioData);
      audioData.close();
      while (encoder.encodeQueueSize > 8) await breathe();
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  return { chunks, codec: chosen.codec, sampleRate, numberOfChannels };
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
  sequence: Sequence,
): Promise<{ blob: Blob; frames: number; audio: ExportResult["audio"] }> {
  const { fps } = doc.meta;
  const frames = sequence.entries;
  const renderer = createFrameRenderer(doc, options.scale, "#ffffff");

  // Ses önce karıştırılıp kodlanır; muxer'ın ses izini bilmesi gerekir. Aralık seçiliyse ses de
  // aralığın başından başlar.
  const mix = await audioEngine.mixdown(
    sequence.audio,
    fps,
    frames.length,
    48_000,
    sequence.audioFrom,
  );
  const audio = mix ? await encodeAudio(mix, format, options.signal) : null;
  const audioStatus: ExportResult["audio"] = !mix ? "none" : audio ? "included" : "unsupported";
  const audioTrack = audio && {
    numberOfChannels: audio.numberOfChannels,
    sampleRate: audio.sampleRate,
  };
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
      ...(audio && audioTrack ? { audio: { codec: audio.codec, ...audioTrack } } : {}),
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
      ...(audioTrack ? { audio: { codec: "A_OPUS", ...audioTrack } } : {}),
    });
  }
  if (!config) {
    throw new Error(`This browser can't encode ${format.toUpperCase()}. Try another format.`);
  }

  for (const { chunk, meta } of audio?.chunks ?? []) muxer.addAudioChunk(chunk, meta);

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
    for (const [i, entry] of frames.entries()) {
      throwIfAborted(options.signal);
      if (failure) throw failure;
      await renderer.render(entry);
      // Video aralığın başından (0 saniyeden) başlar.
      const videoFrame = new VideoFrame(renderer.canvas, {
        timestamp: Math.round(i * frameDuration),
        duration: Math.round(frameDuration),
      });
      // İki saniyede bir anahtar kare: videoda ileri-geri atlama hızlı olsun.
      encoder.encode(videoFrame, { keyFrame: i % (fps * 2) === 0 });
      videoFrame.close();
      options.onProgress(i + 1, frames.length);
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
  return { blob: new Blob([muxer.target.buffer], { type }), frames: encoded, audio: audioStatus };
}

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, "_");

/** Dosya adı: doküman adı, düzen varsa düzenin, kostüm varsa kostümün adı. */
export function fileBaseName(doc: KareDocument, compName?: string, skinName?: string): string {
  const base = safeName(doc.meta.name.trim() || "Untitled");
  const comp = compName === undefined ? "" : `-${safeName(compName.trim() || "Comp")}`;
  const skin = skinName === undefined ? "" : `-${safeName(skinName.trim() || "Skin")}`;
  return base + comp + skin;
}

export async function exportDocument(
  source: KareDocument,
  options: ExportOptions,
): Promise<ExportResult> {
  const info = EXPORT_FORMATS.find((f) => f.id === options.format);
  if (!info) throw new Error(`Unknown format: ${options.format}`);
  if (options.format === "json") {
    return {
      blob: new Blob([serializeJson(source)], { type: "application/json" }),
      name: `${fileBaseName(source)}.${info.extension}`,
      frames: 0,
      audio: "none",
    };
  }
  // Bütün sahneler yalnızca kare kare çıktılarda (PNG, GIF, video).
  const allScenes =
    options.scenes === "all" &&
    (source.scenes?.length ?? 0) > 1 &&
    ["png", "gif", "mp4", "webm"].includes(options.format);
  const comp =
    options.comp && !allScenes ? source.comps?.find((c) => c.id === options.comp) : undefined;
  if (options.comp && !allScenes && !comp) throw new Error("The layer comp was deleted");
  const skinLayer = options.skin ? findLayer(source, options.skin.layerId) : undefined;
  const skin =
    options.skin && skinLayer && isSkinnable(skinLayer)
      ? skinLayer.skins?.find((s) => s.id === options.skin?.skinId)
      : undefined;
  if (options.skin && !skin) throw new Error("The skin was deleted");
  const dressed =
    options.skin && skin ? withActiveSkin(source, options.skin.layerId, skin.id) : source;
  const doc = comp ? withComp(dressed, comp.id) : dressed;
  const list = exportFrames(doc.meta.duration, options.range);
  const sequence = allScenes ? allScenesSequence(source) : sceneSequence(doc, options.range);
  const partial = !allScenes && list.length < playedFrameCount(doc.meta);
  // Aralık seçiliyse dosya adı hangi kareler olduğunu söyler.
  const range = partial ? `-frames-${list[0]}-${list.at(-1)}` : allScenes ? "-all-scenes" : "";
  const base = fileBaseName(doc, comp?.name, skin?.name) + range;
  const name = `${base}.${info.extension}`;
  const frames = sequence.entries.length;

  switch (options.format) {
    case "html": {
      // Oynatıcının kodu yalnızca burada yüklenir (ana pakete girmez).
      const [{ default: code }, { default: css }, { buildPlayerHtml }] = await Promise.all([
        import("virtual:kare-player-bundle"),
        import("../player/player.css?raw"),
        import("./html"),
      ]);
      const html = buildPlayerHtml(doc, code, css);
      options.onProgress(1, 1);
      return {
        blob: new Blob([html], { type: "text/html" }),
        name: `${fileBaseName(doc, comp?.name, skin?.name)}.html`,
        frames: playedFrameCount(doc.meta),
        audio: doc.audio.length > 0 ? "included" : "none",
      };
    }
    case "lottie": {
      const { exportLottie } = await import("./lottie");
      const result = exportLottie(doc, list);
      options.onProgress(list.length, list.length);
      return {
        blob: new Blob([JSON.stringify(result.json)], { type: "application/json" }),
        name: `${base}-lottie.json`,
        frames,
        audio: "none",
        warnings: result.warnings,
      };
    }
    case "png":
      return {
        blob: await exportPng(doc, options, sequence),
        name: `${base}-png.zip`,
        frames,
        audio: "none",
      };
    case "sheet":
      return {
        blob: await exportSpriteSheet(doc, options, sequence, base),
        name: `${base}-sheet.zip`,
        frames,
        audio: "none",
      };
    case "gif":
      return { blob: await exportGif(doc, options, sequence), name, frames, audio: "none" };
    case "mp4":
    case "webm": {
      const video = await encodeVideo(doc, options, options.format, sequence);
      return { blob: video.blob, name, frames: video.frames, audio: video.audio };
    }
  }
}
