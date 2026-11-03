import {
  createId,
  deleteBrush,
  findBrush,
  updateBrush,
  type BrushSettings,
  type DocumentStore,
  type KareDocument,
  type StrokeBrush,
} from "@kare/core";
import { useState } from "react";
import { BrushPreview } from "./BrushPreview";
import { NumberField } from "./NumberField";

interface BrushDialogProps {
  /** Asıl doküman ve depo: içe aktarılan fırçanın adı ve silinmesi dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  brush: StrokeBrush;
  /** Önizlemenin rengi ve kalınlığı (geçerli çizgi). */
  color: string | null;
  width: number;
  /** Ayarları seçili şekillere ve yeni şekillere uygular (verilen transaction ile). */
  onApply: (brush: StrokeBrush, transaction: string) => void;
  onClose: () => void;
}

const percent = (n: number) => Math.round(n * 100);

/**
 * Fırça ayarları penceresi (Width hariç; o Color bölümündedir). Değişiklikler önce önizlemede
 * görünür, Apply ile tek undo adımında uygulanır; Cancel ya da Esc vazgeçer. İçe aktarılan
 * fırçanın adı da burada değişir, fırça buradan silinir.
 */
export function BrushDialog({
  doc,
  store,
  brush,
  color,
  width,
  onApply,
  onClose,
}: BrushDialogProps) {
  const [settings, setSettings] = useState<BrushSettings>(brush.settings);
  const own = doc.brushes.find((b) => b.id === brush.id);
  const [name, setName] = useState(own?.name ?? "");
  const definition = findBrush(doc, brush.id);
  const set = (patch: Partial<BrushSettings>) => setSettings({ ...settings, ...patch });
  const draft: StrokeBrush = { ...brush, settings };

  const apply = () => {
    // Ad ve ayarlar tek undo adımı olsun.
    const transaction = createId("tx");
    const trimmed = name.trim();
    if (own && trimmed && trimmed !== own.name) {
      store.execute(
        updateBrush(store.getState().doc, own.id, { name: trimmed }, "Rename brush"),
        transaction,
      );
    }
    onApply(draft, transaction);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="modal brush-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brush-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          // Yazarken uygulama kısayolları çalışmasın.
          e.stopPropagation();
        }}
      >
        <h2 id="brush-title">Brush settings · {definition?.name ?? "Missing brush"}</h2>

        <BrushPreview doc={doc} brush={draft} color={color ?? "#16171b"} width={width} />
        <p className="hint">The stroke width is set in the Color section.</p>

        {own && (
          <div className="prop-row" title="Brushes you import are saved inside the project file">
            <span className="prop-label">Name</span>
            <input
              className="prop-name-input"
              value={name}
              aria-label="Brush name"
              onChange={(e) => setName(e.target.value)}
            />
            <button
              type="button"
              title="Delete this brush from the project; strokes that use it become plain lines"
              onClick={() => {
                store.execute(deleteBrush(store.getState().doc, own.id));
                onClose();
              }}
            >
              Delete brush
            </button>
          </div>
        )}

        <div className="prop-row" title="Gap between brush stamps, as % of the stroke width">
          <span className="prop-label">Spacing</span>
          <NumberField
            className="axis-field"
            label="%"
            value={settings.spacing}
            min={1}
            max={1000}
            onCommit={(spacing) => set({ spacing })}
          />
        </div>
        <div className="prop-row" title="Random variation for every stamp">
          <span className="prop-label">Jitter</span>
          <NumberField
            className="axis-field"
            label="Angle°"
            value={settings.angleJitter}
            min={0}
            max={180}
            onCommit={(angleJitter) => set({ angleJitter })}
          />
          <NumberField
            className="axis-field"
            label="Size%"
            value={percent(settings.sizeJitter)}
            min={0}
            max={100}
            onCommit={(v) => set({ sizeJitter: v / 100 })}
          />
        </div>
        <div className="prop-row">
          <span className="prop-label" />
          <NumberField
            className="axis-field"
            label="Opacity%"
            value={percent(settings.opacityJitter)}
            min={0}
            max={100}
            onCommit={(v) => set({ opacityJitter: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label="Scatter%"
            value={percent(settings.scatter)}
            min={0}
            max={500}
            onCommit={(v) => set({ scatter: v / 100 })}
          />
        </div>
        <div className="prop-row" title="Thin ends of open strokes, as % of the stroke length">
          <span className="prop-label">Taper</span>
          <NumberField
            className="axis-field"
            label="Start%"
            value={percent(settings.taperStart)}
            min={0}
            max={50}
            onCommit={(v) => set({ taperStart: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label="End%"
            value={percent(settings.taperEnd)}
            min={0}
            max={50}
            onCommit={(v) => set({ taperEnd: v / 100 })}
          />
        </div>
        <label className="check-row" title="Turn each stamp along the stroke">
          <input
            type="checkbox"
            checked={settings.align}
            onChange={(e) => set({ align: e.target.checked })}
          />
          Follow stroke direction
        </label>
        <label
          className="check-row"
          title="Paint the brush in the stroke color: dark parts become the stroke color, light and transparent parts disappear"
        >
          <input
            type="checkbox"
            checked={settings.tint}
            onChange={(e) => set({ tint: e.target.checked })}
          />
          Tint with stroke color
        </label>
        <label
          className="check-row"
          title="On: the stroke looks the same on every frame. Off: the random variation changes every frame (a hand-drawn 'boiling' line)"
        >
          <input
            type="checkbox"
            checked={settings.stable}
            onChange={(e) => set({ stable: e.target.checked })}
          />
          Same on every frame
        </label>

        <div className="modal-actions">
          <button
            type="button"
            disabled={!definition}
            title="Go back to this brush's own settings"
            onClick={() => definition && setSettings(definition.defaults)}
          >
            Reset
          </button>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={apply}>
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
