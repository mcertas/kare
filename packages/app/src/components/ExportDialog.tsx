import {
  allSceneDocuments,
  gameClips,
  gameEvents,
  skinnedLayers,
  type Id,
  type KareDocument,
} from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { useFocusOnOpen } from "./focusOnOpen";
import {
  EXPORT_FORMATS,
  exportDocument,
  exportFrames,
  type ExportFormat,
  type ExportResult,
} from "../export/exporter";
import { downloadBlob } from "../files";
import { NumberField } from "./NumberField";

interface ExportDialogProps {
  doc: KareDocument;
  onClose: () => void;
}

type Status =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number; label: string }
  | { kind: "done"; text: string }
  | { kind: "error"; text: string };

const SCALES = [
  { value: 1, label: "100%" },
  { value: 0.5, label: "50%" },
  { value: 0.25, label: "25%" },
];

export function ExportDialog({ doc, onClose }: ExportDialogProps) {
  // Açılınca odak pencerede: Esc hemen kapatır (v2.10.1).
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusOnOpen(dialogRef);
  const firstSupported = EXPORT_FORMATS.find((f) => f.supported())?.id ?? "png";
  const [format, setFormat] = useState<ExportFormat>(firstSupported);
  const [scale, setScale] = useState(format === "gif" ? 0.5 : 1);
  const [transparent, setTransparent] = useState(false);
  /**
   * Katman düzeni (v1.9); `null` = katmanların şu anki görünürlüğü, `"each"` = her düzen ayrı
   * dosya (v1.13, sırayla).
   */
  const [comp, setComp] = useState<Id | null | "each">(null);
  /** Kare aralığı (v1.13); `null` = bütün animasyon. */
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const comps = doc.comps ?? [];
  /**
   * Kostüm (v2.12): `""` = katmanlarda giyili olanlar; `"<katman>:<kostüm>"` tek kostüm;
   * `"<katman>:each"` o katmanın her kostümü ayrı dosya.
   */
  const [skinChoice, setSkinChoice] = useState("");
  const skinned = skinnedLayers(doc);
  /** Sahneler (v2.0): etkin sahne ya da bütün sahneler tek dosyada. */
  const [scenes, setScenes] = useState<"current" | "all">("current");
  const sceneDocs = allSceneDocuments(doc);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);
  const running = status.kind === "running";
  const { width, height, duration, fps } = doc.meta;

  // Pencere kapanırsa süren dışa aktarma da durur.
  useEffect(() => () => abort.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    abort.current = controller;
    // Kuyruk: tek dosya ya da her düzen için bir dosya, sırayla.
    const compQueue: (Id | null)[] =
      comp === "each" && format !== "json" && !allScenes
        ? comps.map((c) => c.id)
        : [comp === "each" ? null : comp];
    // Kostümler: her düzen her kostümle (ikisi de "each" ise hepsinin birleşimi).
    const [skinLayerId = "", skinId = ""] = skinChoice.split(":");
    const skinLayer = skinned.find((l) => l.id === skinLayerId);
    const skinQueue: ({ layerId: Id; skinId: Id } | null)[] =
      !skinLayer || format === "json" || allScenes
        ? [null]
        : skinId === "each"
          ? (skinLayer.skins ?? []).map((s) => ({ layerId: skinLayer.id, skinId: s.id }))
          : [{ layerId: skinLayer.id, skinId }];
    const queue = compQueue.flatMap((c) => skinQueue.map((k) => ({ comp: c, skin: k })));
    const results: ExportResult[] = [];
    try {
      for (const [i, target] of queue.entries()) {
        const compName = comps.find((c) => c.id === target.comp)?.name;
        const skinName = skinLayer?.skins?.find((s) => s.id === target.skin?.skinId)?.name;
        const what = [compName, skinName].filter(Boolean).join(", ");
        const label = queue.length > 1 ? `${what} (${i + 1} of ${queue.length}) · ` : "";
        setStatus({ kind: "running", done: 0, total: frameCount, label });
        const result = await exportDocument(doc, {
          format,
          scale,
          transparent,
          comp: allScenes ? null : target.comp,
          skin: allScenes ? null : target.skin,
          range: allScenes ? null : range,
          scenes: allScenes ? "all" : "current",
          signal: controller.signal,
          onProgress: (done, total) => setStatus({ kind: "running", done, total, label }),
        });
        downloadBlob(result.blob, result.name);
        results.push(result);
      }
      const last = results.at(-1);
      if (!last) return;
      const size = (results.reduce((n, r) => n + r.blob.size, 0) / 1024 / 1024).toFixed(1);
      const frames = format === "json" ? "" : ` · ${last.frames} frames`;
      const audio =
        last.audio === "included"
          ? " · with sound"
          : last.audio === "unsupported"
            ? " · without sound (this browser can't encode audio)"
            : "";
      const files =
        results.length > 1
          ? `${results.length} files (${results.map((r) => r.name).join(", ")})`
          : last.name;
      const warnings = [...new Set(results.flatMap((r) => r.warnings ?? []))];
      setStatus({
        kind: "done",
        text: [`Downloaded ${files}${frames}${audio} · ${size} MB`, ...warnings].join(" "),
      });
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
  /** Kare kare çizilen biçimler (boyut ve saydam zemin seçeneği olanlar). */
  const isRaster =
    format === "png" ||
    format === "sheet" ||
    format === "gif" ||
    format === "mp4" ||
    format === "webm";
  // Bütün sahneler yalnızca kare kare çizilen biçimlerde (sprite sheet hariç: tek sahne).
  const allScenes = scenes === "all" && sceneDocs.length > 1 && isRaster && format !== "sheet";
  const frameList = exportFrames(duration, range);
  const frameCount = allScenes
    ? sceneDocs.reduce((n, d) => n + d.meta.duration, 0)
    : frameList.length;
  const outWidth = Math.round((width * scale) / 2) * 2;
  const outHeight = Math.round((height * scale) / 2) * 2;

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && !running && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        onKeyDown={(e) => {
          // Esc kapatır (v2.10.1); dışa aktarma sürerken kapanmaz.
          if (e.key === "Escape" && !running) onClose();
          e.stopPropagation();
        }}
      >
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
                  // Sprite sheet: oyunlarda saydam zemin ve küçük kareler olağandır.
                  if (f.id === "sheet") {
                    setTransparent(true);
                    if (scale > 0.5) setScale(0.5);
                  }
                }}
              />
              {f.label}
              {!f.supported() && " — not available in this browser"}
            </label>
          ))}
        </fieldset>

        {isFrames && (
          <div className="export-options">
            {isRaster && (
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
            )}
            {sceneDocs.length > 1 && isRaster && (
              <label
                className="inline-field"
                title="Export the scene you see, or all scenes one after another in one file"
              >
                Scenes
                <select
                  value={scenes}
                  disabled={running}
                  onChange={(e) => setScenes(e.target.value === "all" ? "all" : "current")}
                >
                  <option value="current">This scene</option>
                  <option value="all">All scenes (one file)</option>
                </select>
              </label>
            )}
            {comps.length > 0 && !allScenes && (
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
                  {comps.length > 1 && <option value="each">Each comp (one file each)</option>}
                </select>
              </label>
            )}
            {skinned.length > 0 && !allScenes && (
              <label
                className="inline-field"
                title="Export the characters in another skin (Skins section of a bone or group layer)"
              >
                Skins
                <select
                  value={skinChoice}
                  disabled={running}
                  onChange={(e) => setSkinChoice(e.target.value)}
                >
                  <option value="">As worn now</option>
                  {skinned.map((l) => (
                    <optgroup key={l.id} label={l.name}>
                      {(l.skins ?? []).map((s) => (
                        <option key={s.id} value={`${l.id}:${s.id}`}>
                          {s.name}
                        </option>
                      ))}
                      {(l.skins?.length ?? 0) > 1 && (
                        <option value={`${l.id}:each`}>Each skin (one file each)</option>
                      )}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            {format !== "html" && !allScenes && (
              <div className="inline-field export-range">
                <label className="inline-field">
                  Frames
                  <select
                    value={range ? "range" : "all"}
                    disabled={running}
                    onChange={(e) =>
                      setRange(e.target.value === "all" ? null : { from: 0, to: duration - 1 })
                    }
                  >
                    <option value="all">All</option>
                    <option value="range">Range</option>
                  </select>
                </label>
                {range && (
                  <>
                    <NumberField
                      className="axis-field"
                      label="From"
                      live={false}
                      value={range.from}
                      min={0}
                      max={duration - 1}
                      onCommit={(from) =>
                        setRange({
                          from: Math.round(from),
                          to: Math.max(Math.round(from), range.to),
                        })
                      }
                    />
                    <NumberField
                      className="axis-field"
                      label="To"
                      live={false}
                      value={range.to}
                      min={0}
                      max={duration - 1}
                      onCommit={(to) =>
                        setRange({ from: Math.min(range.from, Math.round(to)), to: Math.round(to) })
                      }
                    />
                  </>
                )}
              </div>
            )}
            {format === "sheet" && (
              <p className="hint">
                All frames in one PNG and a .json that game engines read (Aseprite format: Phaser,
                Godot, Unity, Defold). Markers set as a clip start or an event in the marker dialog
                become animations and events. Clips: {gameClips(doc).length}, events:{" "}
                {gameEvents(doc).length}.
              </p>
            )}
            {(format === "png" || format === "sheet") && (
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
            {format === "html" && (
              <p className="hint">
                One .html file with the animation and a player: it plays in any browser, also
                offline, and can be put on a website. It always holds the whole animation
                {doc.audio.length > 0 ? ", with sound" : ""}.
              </p>
            )}
            {format === "lottie" && (
              <p className="hint">
                For web and mobile apps (Lottie players). Vector layers only, as moved by bones,
                warps and the camera; images, text, gradients, effects and masks are left out.
                {doc.audio.length > 0 ? " Lottie has no sound." : ""}
              </p>
            )}
            {format !== "html" && (
              <p className="hint">
                {isRaster ? `${outWidth} × ${outHeight} px · ` : ""}
                {frameCount} frames
                {allScenes
                  ? ` (${sceneDocs.length} scenes)`
                  : range
                    ? ` (${frameList[0]}–${frameList.at(-1)})`
                    : ""}{" "}
                · {fps} FPS · {(frameCount / fps).toFixed(1)} s
                {format === "gif" &&
                  " · GIF frame delays use 10 ms steps, so the speed may differ slightly"}
                {doc.audio.length > 0 &&
                  (format === "mp4" || format === "webm"
                    ? " · Includes the sound"
                    : " · This format has no sound")}
              </p>
            )}
          </div>
        )}

        {status.kind === "running" && (
          <div className="progress">
            <progress value={status.done} max={status.total} />
            <span>
              {status.label}Frame {status.done} / {status.total}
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
