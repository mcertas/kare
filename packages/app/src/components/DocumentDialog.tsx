import {
  createId,
  flattenLayers,
  renameDocument,
  updateMeta,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import { useState } from "react";

interface DocumentDialogProps {
  doc: KareDocument;
  store: DocumentStore;
  onClose: () => void;
}

interface Field {
  key: "width" | "height" | "fps" | "duration";
  label: string;
  min: number;
  max: number;
  unit: string;
}

const FIELDS: Field[] = [
  { key: "width", label: "Genişlik", min: 1, max: 16384, unit: "px" },
  { key: "height", label: "Yükseklik", min: 1, max: 16384, unit: "px" },
  { key: "fps", label: "Kare hızı", min: 1, max: 120, unit: "FPS" },
  { key: "duration", label: "Süre", min: 1, max: 100000, unit: "kare" },
];

/** Doküman ayarları: ad, boyut, kare hızı, süre ve içerik özeti. Tek undo adımıyla uygulanır. */
export function DocumentDialog({ doc, store, onClose }: DocumentDialogProps) {
  const [name, setName] = useState(doc.meta.name);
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
  const valid = Object.values(parsed).every((n) => n !== null) && name.trim() !== "";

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
        <h2 id="doc-title">Doküman ayarları</h2>

        <label className="field">
          <span>Ad</span>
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
              <span>{label}</span>
              <div className="unit-input">
                <input
                  type="number"
                  min={min}
                  max={max}
                  step={1}
                  value={values[key]}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                />
                <span>{unit}</span>
              </div>
            </label>
          ))}
        </div>
        <p className="hint">
          {duration} kare = {(duration / fps).toFixed(2)} saniye. Anahtarlar kare numarasında kalır:
          kare hızını değiştirmek animasyonu hızlandırır ya da yavaşlatır. Boyutu değiştirmek
          çizimleri ölçeklemez, yalnızca sahne alanını değiştirir.
        </p>

        <dl className="props doc-stats">
          <dt>Katman</dt>
          <dd>{layers.length}</dd>
          <dt>Şekil / nokta</dt>
          <dd>
            {shapes.length} / {points}
          </dd>
          <dt>Anahtar</dt>
          <dd>{keys}</dd>
        </dl>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>
            İptal
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            Uygula
          </button>
        </div>
      </form>
    </div>
  );
}
