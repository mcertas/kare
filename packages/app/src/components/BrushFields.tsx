import {
  listBrushes,
  strokeBrush,
  type BrushSettings,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import { NumberField } from "./NumberField";

interface BrushFieldsProps {
  brush: StrokeBrush | undefined;
  /** Seçili şekillere ve yeni şekillere uygular (`undefined`: düz çizgi). */
  onChange: (patch: Partial<ShapeStyle>) => void;
}

const percent = (n: number) => Math.round(n * 100);

/** Çizginin fırçası ve ayarları (Color bölümünde, Width'in altında). */
export function BrushFields({ brush, onChange }: BrushFieldsProps) {
  const settings = brush?.settings;
  const set = (patch: Partial<BrushSettings>) =>
    brush && onChange({ brush: { ...brush, settings: { ...brush.settings, ...patch } } });

  return (
    <div className="brush-fields">
      <label className="prop-row" title="Draw the stroke with a brush instead of a plain line">
        <span className="prop-label">Brush</span>
        <select
          className="prop-wide"
          value={brush?.id ?? ""}
          onChange={(e) =>
            onChange({ brush: e.target.value ? strokeBrush(e.target.value) : undefined })
          }
        >
          <option value="">Plain line</option>
          {listBrushes().map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
          {brush && !listBrushes().some((b) => b.id === brush.id) && (
            <option value={brush.id}>Missing brush</option>
          )}
        </select>
      </label>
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
