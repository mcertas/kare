import {
  createId,
  flattenLayers,
  renameDocument,
  updateMeta,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import { useState } from "react";

import { msg, t } from "../i18n";
interface DocumentDialogProps {
  doc: KareDocument;
  store: DocumentStore;
  /** Hizalama ızgarasının aralığı; dokümana değil tarayıcı tercihine yazılır. */
  gridSize: number;
  onGridSize: (size: number) => void;
  onClose: () => void;
}

const GRID_MIN = 1;
const GRID_MAX = 1000;

interface Field {
  key: "width" | "height" | "fps" | "duration";
  label: string;
  min: number;
  max: number;
  unit: string;
}

const FIELDS: Field[] = [
  { key: "width", label: msg("Width"), min: 1, max: 16384, unit: "px" },
  { key: "height", label: msg("Height"), min: 1, max: 16384, unit: "px" },
  { key: "fps", label: msg("Frame rate"), min: 1, max: 120, unit: "FPS" },
  { key: "duration", label: msg("Duration"), min: 1, max: 100000, unit: msg("frames") },
];

/** Doküman ayarları: ad, boyut, kare hızı, süre ve içerik özeti. Tek undo adımıyla uygulanır. */
export function DocumentDialog({ doc, store, gridSize, onGridSize, onClose }: DocumentDialogProps) {
  const [name, setName] = useState(doc.meta.name);
  const [grid, setGrid] = useState(String(gridSize));
  const gridValue = Number(grid);
  const gridValid = Number.isFinite(gridValue) && gridValue >= GRID_MIN && gridValue <= GRID_MAX;
  const [values, setValues] = useState<Record<Field["key"], string>>({
    width: String(doc.meta.width),
    height: String(doc.meta.height),
    fps: String(doc.meta.fps),
    duration: String(doc.meta.duration),
  });

  const parsed = Object.fromEntries(
    FIELDS.map(({ key, min, max }) => {
      const n = Number(values[key]);
      return [key, Number.isInteger(n) && n >= min && n <= max ? n : null];
    }),
  ) as Record<Field["key"], number | null>;
  const valid = Object.values(parsed).every((n) => n !== null) && name.trim() !== "" && gridValid;

  const layers = flattenLayers(doc.layers).map((entry) => entry.layer);
  const shapes = layers.flatMap((l) => (l.type === "vector" ? l.shapes : []));
  const points = shapes.reduce(
    (n, s) => n + s.contours.reduce((m, c) => m + c.points.length, 0),
    0,
  );
  const keys =
    Object.values(doc.animation.layers).reduce(
      (n, channels) => n + Object.values(channels).reduce((m, c) => m + (c?.keys.length ?? 0), 0),
      0,
    ) + Object.values(doc.animation.points).reduce((n, c) => n + c.keys.length, 0);

  const apply = () => {
    const { width, height, fps, duration } = parsed;
    if (!valid || width === null || height === null || fps === null || duration === null) return;
    if (gridValue !== gridSize) onGridSize(gridValue);
    // Ad ve ayarlar tek undo adımı olsun.
    const transaction = createId("tx");
    const current = store.getState().doc;
    if (name.trim() !== current.meta.name) {
      store.execute(renameDocument(current, name.trim()), transaction);
    }
    const meta = store.getState().doc.meta;
    if (
      width !== meta.width ||
      height !== meta.height ||
      fps !== meta.fps ||
      duration !== meta.duration
    ) {
      store.execute(
        updateMeta(store.getState().doc, { width, height, fps, duration }),
        transaction,
      );
    }
    onClose();
  };

  const fps = parsed.fps ?? doc.meta.fps;
  const duration = parsed.duration ?? doc.meta.duration;

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-title"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          // Yazarken uygulama kısayolları çalışmasın.
          e.stopPropagation();
        }}
      >
        <h2 id="doc-title">{t("Document settings")}</h2>

        <label className="field">
          <span>{t("Name")}</span>
          <input
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <div className="doc-grid">
          {FIELDS.map(({ key, label, min, max, unit }) => (
            <label key={key} className={`field ${parsed[key] === null ? "invalid" : ""}`}>
              <span>{t(label)}</span>
              <div className="unit-input">
                <input
                  type="number"
                  min={min}
                  max={max}
                  step={1}
                  value={values[key]}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                />
                <span>{t(unit)}</span>
              </div>
            </label>
          ))}
          <label
            className={`field ${gridValid ? "" : "invalid"}`}
            title={t(
              "Spacing of the grid shown with View → Toggle Grid ('). Saved in this browser, not in the file.",
            )}
          >
            <span>{t("Grid")}</span>
            <div className="unit-input">
              <input
                type="number"
                min={GRID_MIN}
                max={GRID_MAX}
                step="any"
                value={grid}
                onChange={(e) => setGrid(e.target.value)}
              />
              <span>{t("px")}</span>
            </div>
          </label>
        </div>
        <p className="hint">
          {t(
            "{frames} frames = {seconds} seconds. Keys stay on their frame numbers: changing the frame rate speeds the animation up or slows it down. Changing the size doesn't scale the drawings; it only changes the stage area.",
            { frames: duration, seconds: (duration / fps).toFixed(2) },
          )}
        </p>

        <dl className="props doc-stats">
          <dt>{t("Layers")}</dt>
          <dd>{layers.length}</dd>
          <dt>{t("Shapes / points")}</dt>
          <dd>
            {shapes.length} / {points}
          </dd>
          <dt>{t("Keys")}</dt>
          <dd>{keys}</dd>
        </dl>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            {t("Apply")}
          </button>
        </div>
      </form>
    </div>
  );
}
