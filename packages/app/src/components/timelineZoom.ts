import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { usePreference } from "../preferences";

// Zaman çizelgesinin yakınlığı ve oynatma kafasını izlemesi (ADR 0085).

/** Bir karenin genişliği (piksel): varsayılan, en uzak, en yakın. */
export const DEFAULT_FRAME_WIDTH = 12;
const MIN_FRAME_WIDTH = 0.5;
const MAX_FRAME_WIDTH = 60;
/** Düğmelerin her basışta yakınlaştırma oranı. */
const STEP = 1.5;

const clampWidth = (width: number) => Math.min(MAX_FRAME_WIDTH, Math.max(MIN_FRAME_WIDTH, width));

/** Yuvarlak adımlar: 1, 2, 5, 10, 20, 50… */
function niceSteps(): number[] {
  return Array.from({ length: 6 }, (_, i) => 10 ** i).flatMap((n) => [n, 2 * n, 5 * n]);
}

/** Cetvel: numaralar en az 80 piksel arayla; aradaki çizgiler numaraların alt bölümleri. */
export function rulerSteps(frameWidth: number): { label: number; tick: number } {
  const label = niceSteps().find((n) => n * frameWidth >= 80) ?? 100000;
  const lead = label / 10 ** Math.floor(Math.log10(label));
  // 10 → 5, 20 → 5, 50 → 10; tek kareden ince çizgi olmaz.
  return { label, tick: Math.max(1, lead === 1 ? label / 2 : lead === 2 ? label / 4 : label / 5) };
}

/**
 * Oynatma kafası görünsün diye yatay kaydırma. Oynatırken sayfa çevrilir (kafa sola gelir);
 * dururken yalnızca gerektiği kadar kayar. Kafa zaten görünüyorsa kaydırma değişmez.
 */
export function followScroll(
  view: { readonly left: number; readonly width: number },
  frame: number,
  frameWidth: number,
  playing: boolean,
): number {
  const start = frame * frameWidth;
  const end = start + frameWidth;
  if (start >= view.left && end <= view.left + view.width) return view.left;
  if (playing) return Math.max(0, start - view.width * 0.05);
  return Math.max(0, start < view.left ? start : end - view.width);
}

/** Yakınlık tercihi, Ctrl+tekerlek ve kafayı izleme. `frames`: gösterilen kare sayısı. */
export function useTimelineZoom(
  scrollRef: RefObject<HTMLElement | null>,
  frames: number,
  frame: number,
  playing: boolean,
) {
  const [stored, setStored] = usePreference("timeline.frameWidth", DEFAULT_FRAME_WIDTH);
  const frameWidth = clampWidth(Number.isFinite(stored) ? stored : DEFAULT_FRAME_WIDTH);
  const latest = useRef(frameWidth);
  latest.current = frameWidth;
  /** Yakınlaştırınca yerinde kalacak kare ve ekrandaki yeri. */
  const anchor = useRef<{ frame: number; x: number } | null>(null);

  const zoomAt = useCallback(
    (next: number, x: number) => {
      const el = scrollRef.current;
      if (!el) return;
      anchor.current = { frame: (el.scrollLeft + x) / latest.current, x };
      setStored(clampWidth(next));
    },
    [scrollRef, setStored],
  );

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const at = anchor.current;
    anchor.current = null;
    if (el && at) el.scrollLeft = at.frame * frameWidth - at.x;
  }, [frameWidth, scrollRef]);

  // Ctrl+tekerlek (dokunmatik yüzeyde kıstırma) imlecin altındaki kareyi yerinde tutar. React'in
  // tekerlek dinleyicisi sayfanın yakınlaşmasını engelleyemediğinden doğrudan dinlenir.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const x = e.clientX - el.getBoundingClientRect().left;
      zoomAt(latest.current * Math.exp(-e.deltaY * 0.002), x);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scrollRef, zoomAt]);

  // Kare değişince kafa görünür kalır; kullanıcı kendisi kaydırdıysa kare değişene dek karışılmaz.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const view = { left: el.scrollLeft, width: el.clientWidth };
    const left = followScroll(view, frame, latest.current, playing);
    if (left !== view.left) el.scrollLeft = left;
  }, [frame, playing, scrollRef]);

  /** Düğmeler oynatma kafasının çevresinde yakınlaştırır. */
  const zoomBy = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    const head = (frame + 0.5) * frameWidth - el.scrollLeft;
    const x = head >= 0 && head <= el.clientWidth ? head : el.clientWidth / 2;
    zoomAt(direction > 0 ? frameWidth * STEP : frameWidth / STEP, x);
  };
  const fit = () => {
    const el = scrollRef.current;
    if (el && el.clientWidth > 0) zoomAt(el.clientWidth / Math.max(1, frames), 0);
  };
  return { frameWidth, zoomBy, fit };
}
