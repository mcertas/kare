// Ses ile görüntü senkronunun saf hesapları (DOM'suz, test edilebilir).

/**
 * Her kare için sesin en küçük ve en büyük örneği (kanallar birleştirilerek): dalga formu
 * çizimi için. Sonuç `[min0, max0, min1, max1, ...]`, değerler -1..1.
 */
export function framePeaks(
  channels: readonly Float32Array[],
  sampleRate: number,
  fps: number,
): Float32Array {
  const length = channels[0]?.length ?? 0;
  const perFrame = sampleRate / fps;
  const frames = Math.ceil(length / perFrame);
  const peaks = new Float32Array(frames * 2);
  for (let f = 0; f < frames; f++) {
    const from = Math.floor(f * perFrame);
    const to = Math.min(length, Math.floor((f + 1) * perFrame));
    let min = 0;
    let max = 0;
    for (const data of channels) {
      for (let i = from; i < to; i++) {
        const v = data[i] ?? 0;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    peaks[f * 2] = min;
    peaks[f * 2 + 1] = max;
  }
  return peaks;
}

/**
 * Oynatmada ekranda gösterilecek kare: duyulan sesin karesi. `contextTime` ses saatinin şimdiki
 * değeri, `startTime` seslerin başlatıldığı an, `outputLatency` sesin hoparlöre ulaşma
 * gecikmesi (saniye). Ses henüz duyulmuyorsa başlangıç karesi.
 */
export function heardFrame(
  contextTime: number,
  startTime: number,
  outputLatency: number,
  fps: number,
  startFrame: number,
): number {
  const elapsed = Math.max(0, contextTime - startTime - outputLatency);
  // Kayan nokta hatası tam kare sınırında bir kare geri kalmasın.
  return startFrame + Math.floor(elapsed * fps + 1e-6);
}

/** Bir ses izinin `fromSeconds` anından çalınması için başlatma zamanlaması. */
export function scheduleTrack(
  fromSeconds: number,
  trackStartSeconds: number,
  bufferDuration: number,
): { delay: number; offset: number } | null {
  const offset = fromSeconds - trackStartSeconds;
  if (offset >= bufferDuration) return null;
  // Ses henüz başlamadıysa başlangıcına kadar bekle, başladıysa ortasından çal.
  return offset >= 0 ? { delay: 0, offset } : { delay: -offset, offset: 0 };
}

/** Her karenin ses düzeyi (kanallar boyunca RMS); otomatik ağız senkronu için. */
export function frameLevels(
  channels: readonly Float32Array[],
  sampleRate: number,
  fps: number,
): number[] {
  const length = channels[0]?.length ?? 0;
  const perFrame = sampleRate / fps;
  const frames = Math.ceil(length / perFrame);
  const levels: number[] = [];
  for (let f = 0; f < frames; f++) {
    const from = Math.floor(f * perFrame);
    const to = Math.min(length, Math.floor((f + 1) * perFrame));
    let sum = 0;
    let count = 0;
    for (const data of channels) {
      for (let i = from; i < to; i++) {
        const v = data[i] ?? 0;
        sum += v * v;
        count++;
      }
    }
    levels.push(count > 0 ? Math.sqrt(sum / count) : 0);
  }
  return levels;
}
