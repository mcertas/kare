import type { AudioTrack } from "@kare/core";
import type { Editor } from "@kare/tools";
import { useCallback, useEffect, useRef, useState } from "react";
import { audioEngine, type AudioPlayback } from "./audio/engine";
import { FIRST_FRAME } from "@kare/core";

export interface Playback {
  playing: boolean;
  loop: boolean;
  setLoop: (loop: boolean) => void;
  toggle: () => void;
  stop: () => void;
  /** Yalnızca bu kareler oynar (ikisi de dahil); `null`: bütün animasyon. Dışa aktarma değişmez. */
  range: PlayRange | null;
  setRange: (range: PlayRange | null) => void;
}

export interface PlayRange {
  readonly from: number;
  readonly to: number;
}

/** Oynatılacak kareler: aralık animasyonun dışına taşarsa kırpılır, boş kalırsa hepsi oynar. */
export function playedRange(range: PlayRange | null, duration: number): PlayRange {
  const last = Math.max(FIRST_FRAME, duration);
  if (!range) return { from: FIRST_FRAME, to: last };
  const from = Math.max(FIRST_FRAME, range.from);
  const to = Math.min(last, range.to);
  return from < to ? { from, to } : { from: FIRST_FRAME, to: last };
}

/**
 * Zamana dayalı oynatma: kare, geçen süre × FPS ile hesaplanır. Tarayıcı yavaşlarsa kare
 * atlanır ama animasyon gerçek hızında kalır. Ses varsa saat sesin saatidir: gösterilen kare
 * o an duyulan sesin karesidir (çıkış gecikmesi düşülür), böylece ses ile görüntü kaymaz.
 */
export function usePlayback(
  editor: Editor,
  fps: number,
  duration: number,
  audio: readonly AudioTrack[] = [],
): Playback {
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [range, setRange] = useState<PlayRange | null>(null);
  const { from: first, to: last } = playedRange(range, duration);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  // Oynatma sırasında ses izleri değişirse (ör. sessize alma) baştan kurmak için.
  const audioRef = useRef(audio);
  audioRef.current = audio;

  useEffect(() => {
    if (!playing) return;
    // Kareler 1..süre oynar; 0. kare kurulum karesidir (Moho gibi, v2.27). Kurulum karesinden ya
    // da sondan oynatılınca 1. kareden başlar.
    let startFrame = editor.getState().frame;
    if (startFrame < first || startFrame >= last) {
      startFrame = first;
      editor.setFrame(first);
    }
    let start = performance.now();
    let sound: AudioPlayback | null = audioEngine.play(audioRef.current, fps, startFrame);

    let raf = 0;
    const tick = (now: number) => {
      let frame = sound ? sound.frame() : startFrame + Math.floor(((now - start) / 1000) * fps);
      if (frame > last) {
        if (!loopRef.current) {
          editor.setFrame(last);
          setPlaying(false);
          return;
        }
        // İlk kareye dön; ses de oradan çalsın.
        startFrame = first;
        start = now;
        sound = audioEngine.play(audioRef.current, fps, first);
        frame = first;
      }
      editor.setFrame(frame);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      audioEngine.stop();
    };
  }, [playing, editor, fps, first, last]);

  const toggle = useCallback(() => setPlaying((p) => !p), []);
  const stop = useCallback(() => setPlaying(false), []);
  return { playing, loop, setLoop, toggle, stop, range, setRange };
}
