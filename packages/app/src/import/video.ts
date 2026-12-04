import { sequenceSize } from "./sequence";

// Video içe aktarma (v2.25): videonun kareleri (MP4, WebM; tarayıcının oynatabildiği) belgenin
// kare hızında alınır ve resim dizisi gibi tek bir raster katmanına, her kare bir çizim olarak
// eklenir. Referans ve rotoskop için: kareler JPEG olarak saklanır (dosya küçük kalır).

/** En çok bu kadar kare alınır (bellek ve dosya boyutu). */
export const MAX_VIDEO_FRAMES = 1000;
/** Karelerin JPEG kalitesi. */
const JPEG_QUALITY = 0.88;

export interface VideoFramePlan {
  /** Alınacak karelerin zamanları (saniye). */
  readonly times: number[];
  /** Sınır yüzünden kesildi mi? */
  readonly truncated: boolean;
}

/**
 * Hangi anlardaki kareler alınır: `from`–`to` aralığında (saniye), belgenin kare hızında `step`
 * karede bir (1: her kare, 2: ikişerli). Her an karenin ortasıdır (sınırda yuvarlama hatası
 * önceki kareyi getirmesin). En çok `max` kare.
 */
export function videoFramePlan(
  duration: number,
  fps: number,
  step: number,
  from = 0,
  to = duration,
  max = MAX_VIDEO_FRAMES,
): VideoFramePlan {
  const start = Math.max(0, Math.min(from, duration));
  const end = Math.max(start, Math.min(to, duration));
  const interval = Math.max(1, Math.round(step)) / Math.max(1, fps);
  const times: number[] = [];
  let truncated = false;
  for (let t = start; t < end - 1e-9; t += interval) {
    if (times.length >= max) {
      truncated = true;
      break;
    }
    times.push(Math.min(t + 0.5 / Math.max(1, fps), Math.max(0, duration - 1e-3)));
  }
  return { times, truncated };
}

/** Katmanın adı: dosya adı, uzantısız ("walk.mp4" → "walk"); boşsa "Video". */
export function videoName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").trim() || "Video";
}

/** Çizimlerin boyutu: videonun boyutu (yarı boyutta yarısı), raster sınırına sığdırılmış. */
export function videoSize(width: number, height: number, half: boolean) {
  const k = half ? 0.5 : 1;
  return sequenceSize(Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k)));
}

export interface VideoInfo {
  readonly duration: number;
  readonly width: number;
  readonly height: number;
}

/** Bir olay gelene kadar bekler; hata olayında hata fırlatır. */
function until(video: HTMLVideoElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", fail);
      reject(new Error("unreadable"));
    };
    video.addEventListener(event, done);
    video.addEventListener("error", fail);
  });
}

const UNREADABLE =
  "This video can't be read here. Convert it to MP4 (H.264) or WebM, or export it as an image sequence.";

/** Videoyu açar (oynatmadan); okunamazsa anlaşılır bir hata. Bitince `close` çağrılmalı. */
export async function openVideo(file: Blob): Promise<{
  info: VideoInfo;
  video: HTMLVideoElement;
  close(): void;
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  const close = () => {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  };
  try {
    const loaded = until(video, "loadeddata");
    video.src = url;
    await loaded;
  } catch {
    close();
    throw new Error(UNREADABLE);
  }
  // Tarayıcıların kaydettiği WebM'lerde (ekran kaydı) süre yazılmaz: çok ileri sarınca tarayıcı
  // gerçek süreyi bulur.
  if (video.duration === Infinity) {
    try {
      const seeked = until(video, "seeked");
      video.currentTime = 1e7;
      await seeked;
      const back = until(video, "seeked");
      video.currentTime = 0;
      await back;
    } catch {
      close();
      throw new Error(UNREADABLE);
    }
  }
  const { duration, videoWidth, videoHeight } = video;
  if (!(duration > 0) || !Number.isFinite(duration) || videoWidth === 0 || videoHeight === 0) {
    close();
    throw new Error(UNREADABLE);
  }
  return { info: { duration, width: videoWidth, height: videoHeight }, video, close };
}

/**
 * Plandaki anların karelerini okur: her an için videoyu oraya sarar, kareyi `width`×`height`
 * tuvale çizer ve JPEG data URL olarak döndürür.
 */
export async function readVideoFrames(
  video: HTMLVideoElement,
  times: readonly number[],
  size: { width: number; height: number },
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare the images.");
  const sources: string[] = [];
  for (const [i, time] of times.entries()) {
    const seeked = until(video, "seeked");
    video.currentTime = time;
    try {
      await seeked;
    } catch {
      throw new Error(UNREADABLE);
    }
    ctx.drawImage(video, 0, 0, size.width, size.height);
    sources.push(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    onProgress?.(i + 1, times.length);
  }
  return sources;
}
