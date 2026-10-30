import type { Editor } from "@kare/tools";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Playback {
  playing: boolean;
  loop: boolean;
  setLoop: (loop: boolean) => void;
  toggle: () => void;
  stop: () => void;
}

/**
 * Zamana dayalı oynatma: kare, geçen süre × FPS ile hesaplanır. Tarayıcı yavaşlarsa kare
 * atlanır ama animasyon gerçek hızında kalır (ses senkronu için de gerekli).
 */
export function usePlayback(editor: Editor, fps: number, duration: number): Playback {
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const loopRef = useRef(loop);
  loopRef.current = loop;

  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let startFrame = editor.getState().frame;
    // Sondaysa baştan başla.
    if (startFrame >= duration - 1) {
      startFrame = 0;
      editor.setFrame(0);
    }
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = Math.floor(((now - start) / 1000) * fps);
      let frame = startFrame + elapsed;
      if (frame >= duration) {
        if (!loopRef.current) {
          editor.setFrame(duration - 1);
          setPlaying(false);
          return;
        }
        frame %= duration;
      }
      editor.setFrame(frame);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, editor, fps, duration]);

  const toggle = useCallback(() => setPlaying((p) => !p), []);
  const stop = useCallback(() => setPlaying(false), []);
  return { playing, loop, setLoop, toggle, stop };
}
