import type { Id, KareDocument } from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { EXPORT_FORMATS, exportDocument, type ExportFormat } from "../export/exporter";
import { downloadBlob } from "../files";

interface ExportDialogProps {
  doc: KareDocument;
  onClose: () => void;
}

type Status =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number }
  | { kind: "done"; text: string }
  | { kind: "error"; text: string };

const SCALES = [
  { value: 1, label: "100%" },
  { value: 0.5, label: "50%" },
  { value: 0.25, label: "25%" },
];

export function ExportDialog({ doc, onClose }: ExportDialogProps) {
  const firstSupported = EXPORT_FORMATS.find((f) => f.supported())?.id ?? "png";
  const [format, setFormat] = useState<ExportFormat>(firstSupported);
  const [scale, setScale] = useState(format === "gif" ? 0.5 : 1);
  const [transparent, setTransparent] = useState(false);
  /** Katman düzeni (v1.9); `null` = katmanların şu anki görünürlüğü. */
  const [comp, setComp] = useState<Id | null>(null);
  const comps = doc.comps ?? [];
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  const running = status.kind === "running";
  const { width, height, duration, fps } = doc.meta;

  // Pencere kapanırsa süren dışa aktarma da durur.
  useEffect(() => () => abort.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setStatus({ kind: "running", done: 0, total: duration });
    try {
      const result = await exportDocument(doc, {
        format,
        scale,
        transparent,
        comp,
        signal: controller.signal,
        onProgress: (done, total) => setStatus({ kind: "running", done, total }),
      });
      downloadBlob(result.blob, result.name);
      const size = (result.blob.size / 1024 / 1024).toFixed(1);
      const frames = format === "json" ? "" : ` · ${result.frames} frames`;
      const audio =
        result.audio === "included"
          ? " · with sound"
          : result.audio === "unsupported"
            ? " · without sound (this browser can't encode audio)"
            : "";
      setStatus({ kind: "done", text: `Downloaded ${result.name}${frames}${audio} · ${size} MB` });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatus({ kind: "idle" });
      } else {
        setStatus({ kind: "error", text: error instanceof Error ? error.message : String(error) });
      }
    } finally {
      abort.current = null;
    }
  };

  const isFrames = format !== "json";
  const outWidth = Math.round((width * scale) / 2) * 2;
  const outHeight = Math.round((height * scale) / 2) * 2;

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && !running && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <h2 id="export-title">Export</h2>

        <fieldset className="format-list" disabled={running}>
          {EXPORT_FORMATS.map((f) => (
            <label key={f.id} className={f.supported() ? "" : "unsupported"}>
              <input
                type="radio"
                name="format"
                value={f.id}
                checked={format === f.id}
                disabled={!f.supported()}
                onChange={() => {
                  setFormat(f.id);
                  if (f.id === "gif" && scale > 0.5) setScale(0.5);
                }}
              />
              {f.label}
              {!f.supported() && " — not available in this browser"}
            </label>
          ))}
        </fieldset>

        {isFrames && (
          <div className="export-options">
            <label className="inline-field">
              Size
              <select
                value={scale}
                disabled={running}
                onChange={(e) => setScale(Number(e.target.value))}
              >
                {SCALES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            {comps.length > 0 && (
              <label
                className="inline-field"
                title="Export only the layers of a layer comp (Layer Comps section)"
              >
                Layers
                <select
                  value={comp ?? ""}
                  disabled={running}
                  onChange={(e) => setComp(e.target.value === "" ? null : e.target.value)}
                >
                  <option value="">Visible layers</option>
                  {comps.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {format === "png" && (
              <label className="inline-field">
                <input
                  type="checkbox"
                  checked={transparent}
                  disabled={running}
                  onChange={(e) => setTransparent(e.target.checked)}
                />
                Transparent background
              </label>
            )}
            <p className="hint">
              {outWidth} × {outHeight} px · {duration} frames · {fps} FPS ·{" "}
              {(duration / fps).toFixed(1)} s
              {format === "gif" &&
                " · GIF frame delays use 10 ms steps, so the speed may differ slightly"}
              {doc.audio.length > 0 &&
                (format === "mp4" || format === "webm"
                  ? " · Includes the sound"
                  : " · This format has no sound")}
            </p>
          </div>
        )}

        {status.kind === "running" && (
          <div className="progress">
            <progress value={status.done} max={status.total} />
            <span>
              Frame {status.done} / {status.total}
            </span>
          </div>
        )}
        {status.kind === "done" && <p className="export-done">{status.text}</p>}
        {status.kind === "error" && <p className="error">{status.text}</p>}

        <div className="modal-actions">
          {running ? (
            <button type="button" onClick={() => abort.current?.abort()}>
              Cancel
            </button>
          ) : (
            <>
              <button type="button" onClick={onClose}>
                Close
              </button>
              <button type="button" className="primary" onClick={() => void start()}>
                Export
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
