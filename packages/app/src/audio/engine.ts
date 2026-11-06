import type { AudioTrack } from "@kare/core";
import { frameLevels, framePeaks, heardFrame, scheduleTrack } from "./timing";

/** Seslerin başlatılmasından önce bırakılan pay: tüm izler aynı anda başlasın. */
const SCHEDULE_LEAD = 0.05;
/** Kare adımında çalınan ses parçasının süresi (kare cinsinden). */
const SCRUB_FRAMES = 2;

/** Çalan bir oynatma: duyulan kareyi verir. */
export interface AudioPlayback {
  frame(): number;
}

/**
 * Web Audio ile ses: dosyaları çözer (önbellekli), oynatmayı ses saatine bağlar ve kare
 * adımlarında kısa ses parçası çalar. Tarayıcı ilk kullanıcı etkileşiminden önce sesi
 * başlatmaz; bağlam bu yüzden ilk gerektiğinde oluşturulur.
 */
export class AudioEngine {
  private context: AudioContext | null = null;
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
  private readonly ready = new Map<string, AudioBuffer>();
  private sources: AudioBufferSourceNode[] = [];
  private readonly peakCache = new Map<string, { peaks: Float32Array; duration: number }>();

  private ctx(): AudioContext {
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }

  /** Sesin hoparlöre ulaşma gecikmesi (saniye); tarayıcı bildirmiyorsa temel gecikme. */
  latency(): number {
    const ctx = this.context;
    if (!ctx) return 0;
    return (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
  }

  /** Dosyayı çözer; çözülemezse `null`. Aynı kaynak bir kez çözülür. */
  decode(src: string): Promise<AudioBuffer | null> {
    let pending = this.buffers.get(src);
    if (!pending) {
      pending = fetch(src)
        .then((response) => response.arrayBuffer())
        .then((data) => this.ctx().decodeAudioData(data))
        .then(
          (buffer) => {
            this.ready.set(src, buffer);
            return buffer;
          },
          () => null,
        );
      this.buffers.set(src, pending);
    }
    return pending;
  }

  /** Dalga formu: her kare için en küçük/en büyük örnek (kaynak ve FPS başına önbellekli). */
  async peaks(src: string, fps: number): Promise<{ peaks: Float32Array; duration: number } | null> {
    const key = `${fps}:${src}`;
    const cached = this.peakCache.get(key);
    if (cached) return cached;
    const buffer = await this.decode(src);
    if (!buffer) return null;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    );
    const result = {
      peaks: framePeaks(channels, buffer.sampleRate, fps),
      duration: buffer.duration,
    };
    this.peakCache.set(key, result);
    return result;
  }

  /** Sesin kare başına düzeyi (RMS); çözülemezse `null`. */
  async levels(src: string, fps: number): Promise<number[] | null> {
    const buffer = await this.decode(src);
    if (!buffer) return null;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    );
    return frameLevels(channels, buffer.sampleRate, fps);
  }

  /** İzleri `fromFrame` karesinden süresince çalar; ölçülü değilse hepsini bitene kadar. */
  private schedule(
    tracks: readonly AudioTrack[],
    fps: number,
    fromFrame: number,
    seconds?: number,
  ): number {
    this.stop();
    const ctx = this.ctx();
    const start = ctx.currentTime + SCHEDULE_LEAD;
    const from = fromFrame / fps;
    for (const track of tracks) {
      const buffer = this.ready.get(track.src);
      if (!buffer || track.muted || track.volume <= 0) continue;
      const timing = scheduleTrack(from, track.startFrame / fps, buffer.duration);
      if (!timing || (seconds !== undefined && timing.delay >= seconds)) continue;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = track.volume;
      source.connect(gain).connect(ctx.destination);
      const length = seconds === undefined ? undefined : seconds - timing.delay;
      source.start(start + timing.delay, timing.offset, length);
      this.sources.push(source);
    }
    return start;
  }

  /**
   * Oynatmayı başlatır. Çalınacak ses yoksa `null` (çağıran kendi saatini kullanır); varsa
   * görüntü sesin saatini izler: gösterilen kare, o an duyulan sesin karesidir.
   */
  play(tracks: readonly AudioTrack[], fps: number, fromFrame: number): AudioPlayback | null {
    const audible = tracks.some((t) => !t.muted && t.volume > 0 && this.ready.has(t.src));
    if (!audible) return null;
    const start = this.schedule(tracks, fps, fromFrame);
    const ctx = this.ctx();
    const clockStart = performance.now();
    return {
      // Tarayıcı sesi henüz başlatmadıysa (kullanıcı etkileşimi yok) ses saati durur; o sürede
      // görüntü kendi saatiyle ilerler, ses başlayınca ses saatine geçer.
      frame: () =>
        ctx.state === "running"
          ? heardFrame(ctx.currentTime, start, this.latency(), fps, fromFrame)
          : fromFrame + Math.floor(((performance.now() - clockStart) / 1000) * fps),
    };
  }

  /** Kare adımında (oynatma dışında) o karenin sesinden kısa bir parça. */
  scrub(tracks: readonly AudioTrack[], fps: number, frame: number): void {
    if (!tracks.some((t) => this.ready.has(t.src))) return;
    this.schedule(tracks, fps, frame, SCRUB_FRAMES / fps);
  }

  /**
   * Dokümanın bütün seslerini (başlangıç kareleri, ses düzeyleri ve sessize almalar
   * uygulanmış) tek stereo ize karıştırır; dışa aktarma için. Çalınacak ses yoksa `null`.
   */
  async mixdown(
    tracks: readonly AudioTrack[],
    fps: number,
    frames: number,
    sampleRate = 48_000,
    /** Karışımın başladığı kare (kare aralığıyla dışa aktarma); önceki ses kesilir. */
    fromFrame = 0,
  ): Promise<AudioBuffer | null> {
    const audible = tracks.filter((t) => !t.muted && t.volume > 0);
    const buffers = await Promise.all(audible.map((t) => this.decode(t.src)));
    if (!buffers.some((b) => b !== null)) return null;
    const length = Math.max(1, Math.ceil((frames / fps) * sampleRate));
    const offline = new OfflineAudioContext(2, length, sampleRate);
    audible.forEach((track, i) => {
      const buffer = buffers[i];
      if (!buffer) return;
      const source = offline.createBufferSource();
      source.buffer = buffer;
      const gain = offline.createGain();
      gain.gain.value = track.volume;
      source.connect(gain).connect(offline.destination);
      const at = (track.startFrame - fromFrame) / fps;
      // Aralıktan önce başlayan ses, aralığın başındaki yerinden çalar.
      if (at >= 0) source.start(at);
      else if (-at < buffer.duration) source.start(0, -at);
    });
    return offline.startRendering();
  }

  stop(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Henüz başlamamış ya da zaten bitmiş.
      }
    }
    this.sources = [];
  }
}

/** Uygulamada tek ses bağlamı. */
export const audioEngine = new AudioEngine();
