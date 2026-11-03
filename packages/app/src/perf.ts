/** Son çizimlerin süresi ve sıklığı; performans göstergesi için. */
export interface FrameStatsSnapshot {
  /** Saniyedeki çizim sayısı (son pencerede). */
  readonly fps: number;
  /** Ortalama çizim süresi (ms). */
  readonly renderMs: number;
  /** En yavaş çizim (ms). */
  readonly worstMs: number;
}

const WINDOW_MS = 1000;

/** Kayan pencerede çizim zamanlarını tutar; DOM'a bağımlı değildir (test edilebilir). */
export function createFrameStats() {
  let samples: { at: number; ms: number }[] = [];

  return {
    /** `at` anında başlayan ve `ms` süren bir çizim. */
    record(at: number, ms: number): void {
      samples.push({ at, ms });
      const from = at - WINDOW_MS;
      if (samples[0] && samples[0].at < from) samples = samples.filter((s) => s.at >= from);
    },
    snapshot(now: number): FrameStatsSnapshot {
      const recent = samples.filter((s) => s.at >= now - WINDOW_MS);
      if (recent.length === 0) return { fps: 0, renderMs: 0, worstMs: 0 };
      const total = recent.reduce((sum, s) => sum + s.ms, 0);
      return {
        fps: recent.length * (1000 / WINDOW_MS),
        renderMs: total / recent.length,
        worstMs: Math.max(...recent.map((s) => s.ms)),
      };
    },
  };
}
