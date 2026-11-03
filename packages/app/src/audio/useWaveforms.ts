import type { AudioTrack } from "@kare/core";
import { useEffect, useState } from "react";
import { audioEngine } from "./engine";

/** Dalga formunun kare başına örnek sayısı (zaman çizelgesinde daha ince görünsün). */
export const WAVEFORM_SAMPLES_PER_FRAME = 4;

export interface Waveform {
  /** `[min, max]` çiftleri; kare başına `WAVEFORM_SAMPLES_PER_FRAME` çift. */
  readonly peaks: Float32Array;
  /** Saniye. */
  readonly duration: number;
}

/** Ses izlerinin dalga formları (kaynak → dalga formu); çözülmemiş olanlar listede yok. */
export function useWaveforms(
  tracks: readonly AudioTrack[],
  fps: number,
): ReadonlyMap<string, Waveform> {
  const [waveforms, setWaveforms] = useState<ReadonlyMap<string, Waveform>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const sources = [...new Set(tracks.map((t) => t.src))];
    void Promise.all(
      sources.map(async (src) => {
        const result = await audioEngine.peaks(src, fps * WAVEFORM_SAMPLES_PER_FRAME);
        return result ? ([src, result] as const) : null;
      }),
    ).then((entries) => {
      if (!cancelled) setWaveforms(new Map(entries.filter((e) => e !== null)));
    });
    return () => {
      cancelled = true;
    };
    // Çözme ve tepe hesabı motorda önbellekli; izler değişince tekrar çalışmak ucuz.
  }, [tracks, fps]);

  return waveforms;
}
