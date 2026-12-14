import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { msg, t } from "../i18n";
import { MAX_VIDEO_FRAMES, videoFramePlan, videoSize, type VideoInfo } from "../import/video";

// Video içe aktarma penceresi (v2.25): videonun hangi aralığı, her kare mi ikişerli mi, nereden
// başlayacak, yarı boyut mu, kılavuz mu.

export interface VideoImportOptions {
  readonly from: number;
  readonly to: number;
  /** Belgenin kaç karesinde bir kare alınır (1: her kare, 2: ikişerli); her kare o kadar tutar. */
  readonly step: number;
  readonly startFrame: number;
  readonly half: boolean;
  readonly guide: boolean;
}

interface DialogProps {
  readonly name: string;
  readonly info: VideoInfo;
  readonly fps: number;
  readonly frame: number;
  readonly duration: number;
  readonly onClose: (options: VideoImportOptions | null) => void;
}

const STEPS: readonly (readonly [number, string])[] = [
  [1, msg("Every frame (on ones)")],
  [2, msg("Every 2nd frame (on twos)")],
  [3, msg("Every 3rd frame (on threes)")],
  [4, msg("Every 4th frame (on fours)")],
];

/** Saniye, bir ondalıkla. */
const seconds = (s: number) => Math.round(s * 10) / 10;

function Dialog({ name, info, fps, frame, duration, onClose }: DialogProps) {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(seconds(info.duration));
  const [step, setStep] = useState(1);
  // 0. kare kurulum karesidir; oradayken dizi 1. kareden başlar (v2.27).
  const [startFrame, setStartFrame] = useState(Math.max(1, frame));
  const [half, setHalf] = useState(false);
  const [guide, setGuide] = useState(true);
  const okRef = useRef<HTMLButtonElement>(null);
  const plan = videoFramePlan(info.duration, fps, step, from, to);
  const count = plan.times.length;
  const end = startFrame + count * step;
  const size = videoSize(info.width, info.height, half);

  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const secondsField = (label: string, value: number, set: (v: number) => void) => (
    <label className="prop-row">
      <span className="prop-label">{label}</span>
      <input
        type="number"
        className="prop-wide"
        min={0}
        max={seconds(info.duration)}
        step={0.1}
        value={value}
        onChange={(e) =>
          set(Math.min(seconds(info.duration), Math.max(0, Number(e.target.value) || 0)))
        }
      />
    </label>
  );

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose(null)}
    >
      <div
        className="modal sequence-import"
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-title"
      >
        <h2 id="video-title">{t("Import video")}</h2>
        <p className="hint">
          {t(
            "{name}: {seconds} s, {width} × {height}. Its frames become one raster layer with one drawing per frame, taken at the document's {fps} fps.",
            {
              name,
              seconds: seconds(info.duration),
              width: info.width,
              height: info.height,
              fps,
            },
          )}
        </p>
        {secondsField(t("From (s)"), from, setFrom)}
        {secondsField(t("To (s)"), to, setTo)}
        <label className="prop-row">
          <span className="prop-label">{t("Take")}</span>
          <select
            className="prop-wide"
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
          >
            {STEPS.map(([n, label]) => (
              <option key={n} value={n}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
        <label className="prop-row">
          <span className="prop-label">{t("Start at frame")}</span>
          <input
            type="number"
            className="prop-wide"
            min={0}
            step={1}
            value={startFrame}
            onChange={(e) => setStartFrame(Math.max(0, Math.round(Number(e.target.value) || 0)))}
          />
        </label>
        <label className="check-row" title={t("Smaller file and faster import")}>
          <input type="checkbox" checked={half} onChange={(e) => setHalf(e.target.checked)} />
          {t("Half size ({width} × {height})", {
            width: videoSize(info.width, info.height, true).width,
            height: videoSize(info.width, info.height, true).height,
          })}
        </label>
        <label
          className="check-row"
          title={t(
            "A guide shows only while you work and is never exported: draw the clean lines on a layer above it",
          )}
        >
          <input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />
          {t("Reference only (guide layer, not exported)")}
        </label>
        <p className="hint">
          {count === 0
            ? t("Nothing to import: choose a longer range.")
            : t("{n} drawings of {width} × {height} on frames {first}–{last}.", {
                n: count,
                width: size.width,
                height: size.height,
                first: startFrame,
                last: end - 1,
              })}
          {plan.truncated
            ? ` ${t("Only the first {max} frames are imported; choose a shorter range for the rest.", { max: MAX_VIDEO_FRAMES })}`
            : ""}
          {end - 1 > duration
            ? ` ${t("The document gets longer: {end} frames instead of {duration}.", { end: end - 1, duration })}`
            : ""}
        </p>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            {t("Cancel")}
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            disabled={count === 0}
            onClick={() => onClose({ from, to, step, startFrame, half, guide })}
          >
            {t("Import")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pencereyi açar; kullanıcı içe aktarırsa seçenekler, vazgeçerse `null`. */
export function askVideoImport(
  name: string,
  info: VideoInfo,
  fps: number,
  frame: number,
  duration: number,
): Promise<VideoImportOptions | null> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = (options: VideoImportOptions | null) => {
      root.unmount();
      host.remove();
      previous?.focus();
      resolve(options);
    };
    root.render(
      <Dialog
        name={name}
        info={info}
        fps={fps}
        frame={frame}
        duration={duration}
        onClose={close}
      />,
    );
  });
}
