import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

// Resim dizisi içe aktarma penceresi (v2.22): kaç resim, nereden başlayacak, her biri kaç kare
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
  const [startFrame, setStartFrame] = useState(frame);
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
        <h2 id="sequence-title">Import image sequence</h2>
        <p className="hint">
          {count} image{count === 1 ? "" : "s"}, in this order: {fileNames[0]}
          {count > 1 ? ` … ${fileNames[count - 1]}` : ""}. They become one raster layer,{" "}
          <strong>{name}</strong>, with one drawing per image.
        </p>
        <label className="prop-row">
          <span className="prop-label">Start at frame</span>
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
          <span className="prop-label">Each image</span>
          <select
            className="prop-wide"
            value={hold}
            onChange={(e) => setHold(Number(e.target.value))}
          >
            {HOLDS.map((n) => (
              <option key={n} value={n}>
                {n === 1
                  ? "1 frame (on ones)"
                  : `${n} frames (on ${["", "", "twos", "threes", "fours"][n]})`}
              </option>
            ))}
          </select>
        </label>
        <label
          className="check-row"
          title="A guide shows only while you work and is never exported: draw the clean lines on a layer above it"
        >
          <input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />
          Reference only (guide layer, not exported)
        </label>
        <p className="hint">
          Frames {startFrame}–{end - 1}.
          {end > duration ? ` The document gets longer: ${end} frames instead of ${duration}.` : ""}{" "}
          Move the keys on the layer's row in the timeline to change the timing later.
        </p>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            Cancel
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            onClick={() => onClose({ startFrame, hold, guide })}
          >
            Import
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
