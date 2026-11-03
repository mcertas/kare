import {
  addBrush,
  deleteBrush,
  findBrush,
  listBrushes,
  updateBrush,
  type BrushSettings,
  type DocumentStore,
  type KareDocument,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import { useRef, useState } from "react";
import { readBrushFile } from "../brushImport";
import { BrushPreview } from "./BrushPreview";
import { NumberField } from "./NumberField";

interface BrushFieldsProps {
  /** Asıl doküman ve depo: içe aktarılan fırçalar dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  brush: StrokeBrush | undefined;
  /** Önizlemenin rengi ve kalınlığı (geçerli çizgi). */
  color: string | null;
  width: number;
  /** Seçili şekillere ve yeni şekillere uygular (`undefined`: düz çizgi). */
  onChange: (patch: Partial<ShapeStyle>) => void;
}

const percent = (n: number) => Math.round(n * 100);

/**
 * Çizginin fırçası ve ayarları (Color bölümünde, Width'in altında): yerleşik ve içe aktarılmış
 * fırçalar, PNG'den fırça yapma, içe aktarılmış fırçayı yeniden adlandırma ve silme, önizleme.
 */
export function BrushFields({ doc, store, brush, color, width, onChange }: BrushFieldsProps) {
  const settings = brush?.settings;
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<BrushSettings>) =>
    brush && onChange({ brush: { ...brush, settings: { ...brush.settings, ...patch } } });
  const own = brush && doc.brushes.find((b) => b.id === brush.id);
  const known = brush && findBrush(doc, brush.id);

  const select = (id: string) => {
    const found = id ? findBrush(doc, id) : undefined;
    onChange({ brush: found && { id: found.id, settings: found.defaults } });
  };

  const importFile = async (file: File) => {
    setError(null);
    try {
      const imported = await readBrushFile(file);
      store.execute(addBrush(store.getState().doc, imported));
      onChange({ brush: { id: imported.id, settings: imported.defaults } });
    } catch {
      setError(`Couldn't read ${file.name} as an image.`);
    }
  };

  return (
    <div className="brush-fields">
      <label className="prop-row" title="Draw the stroke with a brush instead of a plain line">
        <span className="prop-label">Brush</span>
        <select
          className="prop-wide"
          value={brush?.id ?? ""}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Plain line</option>
          <optgroup label="Built-in">
            {listBrushes().map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </optgroup>
          {doc.brushes.length > 0 && (
            <optgroup label="In this project">
              {doc.brushes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </optgroup>
          )}
          {brush && !known && <option value={brush.id}>Missing brush</option>}
        </select>
      </label>
      <button
        type="button"
        className="wide"
        title="Make a brush from an image (PNG with transparency works best). Dark, opaque parts take the stroke color."
        onClick={() => fileInput.current?.click()}
      >
        Import brush image…
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/webp,image/gif,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {error && <p className="hint warn">{error}</p>}
      {brush && !known && (
        <p className="hint warn">
          This brush is not in the project; the stroke is drawn as a plain line.
        </p>
      )}
      {brush && known && (
        <BrushPreview doc={doc} brush={brush} color={color ?? "#16171b"} width={width} />
      )}
      {own && (
        <div className="prop-row" title="Brushes you import are saved inside the project file">
          <span className="prop-label">Name</span>
          <input
            key={own.id}
            className="prop-name-input"
            defaultValue={own.name}
            aria-label="Brush name"
            onBlur={(e) => {
              const name = e.target.value.trim();
              if (name && name !== own.name) {
                store.execute(updateBrush(store.getState().doc, own.id, { name }, "Rename brush"));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              e.stopPropagation();
            }}
          />
          <button
            type="button"
            title="Delete this brush from the project; strokes that use it become plain lines"
            onClick={() => store.execute(deleteBrush(store.getState().doc, own.id))}
          >
            Delete
          </button>
        </div>
      )}
      {settings && (
        <>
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
        </>
      )}
    </div>
  );
}
