import type { AudioTrack } from "@kare/core";
import type { Editor } from "@kare/tools";
import { useCallback, useEffect, useRef, useState } from "react";
import { audioEngine, type AudioPlayback } from "./audio/engine";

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
    let startFrame = editor.getState().frame;
    // Sondaysa baştan başla.
    if (startFrame >= duration - 1) {
      startFrame = 0;
      editor.setFrame(0);
    }
    let start = performance.now();
    let sound: AudioPlayback | null = audioEngine.play(audioRef.current, fps, startFrame);

    let raf = 0;
    const tick = (now: number) => {
      let frame = sound ? sound.frame() : startFrame + Math.floor(((now - start) / 1000) * fps);
      if (frame >= duration) {
        if (!loopRef.current) {
          editor.setFrame(duration - 1);
          setPlaying(false);
          return;
        }
        // Başa dön; ses de baştan çalsın.
        startFrame = 0;
        start = now;
        sound = audioEngine.play(audioRef.current, fps, 0);
        frame = 0;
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
