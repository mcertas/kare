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
  const loopRef = useRef(loop);
  loopRef.current = loop;
  // Oynatma sırasında ses izleri değişirse (ör. sessize alma) baştan kurmak için.
  const audioRef = useRef(audio);
  audioRef.current = audio;

  useEffect(() => {
    if (!playing) return;
    // Kareler 1..süre oynar; 0. kare kurulum karesidir (Moho gibi, v2.27). Kurulum karesinden ya
    // da sondan oynatılınca 1. kareden başlar.
    const last = Math.max(FIRST_FRAME, duration);
    let startFrame = editor.getState().frame;
    if (startFrame < FIRST_FRAME || startFrame >= last) {
      startFrame = FIRST_FRAME;
      editor.setFrame(FIRST_FRAME);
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
        // 1. kareye dön; ses de oradan çalsın.
        startFrame = FIRST_FRAME;
        start = now;
        sound = audioEngine.play(audioRef.current, fps, FIRST_FRAME);
        frame = FIRST_FRAME;
      }
      editor.setFrame(frame);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      audioEngine.stop();
    };
  }, [playing, editor, fps, duration]);

  const toggle = useCallback(() => setPlaying((p) => !p), []);
  const stop = useCallback(() => setPlaying(false), []);
  return { playing, loop, setLoop, toggle, stop };
}
