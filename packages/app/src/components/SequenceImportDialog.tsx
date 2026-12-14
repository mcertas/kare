import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { t } from "../i18n";
// Resim dizisi içe aktarma penceresi (v2.23): kaç resim, nereden başlayacak, her biri kaç kare
// görünecek, kılavuz mu olacak.

export interface SequenceImportOptions {
  readonly startFrame: number;
  readonly hold: number;
  readonly guide: boolean;
}

interface DialogProps {
  readonly name: string;
  readonly fileNames: readonly string[];
  readonly frame: number;
  readonly duration: number;
  readonly onClose: (options: SequenceImportOptions | null) => void;
}

const HOLDS = [1, 2, 3, 4] as const;

function Dialog({ name, fileNames, frame, duration, onClose }: DialogProps) {
  // 0. kare kurulum karesidir; oradayken dizi 1. kareden başlar (v2.27).
  const [startFrame, setStartFrame] = useState(Math.max(1, frame));
  const [hold, setHold] = useState(1);
  const [guide, setGuide] = useState(true);
  const okRef = useRef<HTMLButtonElement>(null);
  const count = fileNames.length;
  const end = startFrame + count * hold;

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

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose(null)}
    >
      <div
        className="modal sequence-import"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sequence-title"
      >
        <h2 id="sequence-title">{t("Import image sequence")}</h2>
        <p className="hint">
          {t(
            count === 1
              ? "{n} image, in this order: {files}. It becomes one raster layer, {name}, with one drawing per image."
              : "{n} images, in this order: {files}. They become one raster layer, {name}, with one drawing per image.",
            {
              n: count,
              files: count > 1 ? `${fileNames[0]} … ${fileNames[count - 1]}` : (fileNames[0] ?? ""),
              name,
            },
          )}
        </p>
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
        <label className="prop-row">
          <span className="prop-label">{t("Each image")}</span>
          <select
            className="prop-wide"
            value={hold}
            onChange={(e) => setHold(Number(e.target.value))}
          >
            {HOLDS.map((n) => (
              <option key={n} value={n}>
                {n === 1
                  ? t("1 frame (on ones)")
                  : `${n} frames (on ${["", "", "twos", "threes", "fours"][n]})`}
              </option>
            ))}
          </select>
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
          {t("Frames {first}–{last}.", { first: startFrame, last: end - 1 })}
          {end - 1 > duration
            ? ` ${t("The document gets longer: {end} frames instead of {duration}.", { end: end - 1, duration })}`
            : ""}{" "}
          {t("Move the keys on the layer's row in the timeline to change the timing later.")}
        </p>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            {t("Cancel")}
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            onClick={() => onClose({ startFrame, hold, guide })}
          >
            {t("Import")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pencereyi açar; kullanıcı içe aktarırsa seçenekler, vazgeçerse `null`. */
export function askSequenceImport(
  name: string,
  fileNames: readonly string[],
  frame: number,
  duration: number,
): Promise<SequenceImportOptions | null> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = (options: SequenceImportOptions | null) => {
      root.unmount();
      host.remove();
      previous?.focus();
      resolve(options);
    };
    root.render(
      <Dialog
        name={name}
        fileNames={fileNames}
        frame={frame}
        duration={duration}
        onClose={close}
      />,
    );
  });
}
