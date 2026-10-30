import {
  findLayer,
  type DocumentStore,
  type KareDocument,
  type OrderDirection,
  type ShapeStyle,
} from "@kare/core";
import type { FillRule } from "@kare/geometry";
import { selectedShapes, type Editor, type EditorState } from "@kare/tools";
import { ColorSwatch } from "./ColorPicker";
import { LayerPanel } from "./LayerPanel";
import { LayerProperties } from "./LayerProperties";
import { NumberField } from "./NumberField";

/** Hızlı seçim için 8 renk (tek satır). */
const PALETTE = [
  "#16171b",
  "#ffffff",
  "#e53935",
  "#fb8c00",
  "#ffc83d",
  "#7cb342",
  "#3d74ff",
  "#8e24aa",
];

const ORDER_BUTTONS: { direction: OrderDirection; label: string }[] = [
  { direction: "front", label: "En öne" },
  { direction: "forward", label: "Öne" },
  { direction: "backward", label: "Arkaya" },
  { direction: "back", label: "En arkaya" },
];

interface SidePanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

export function SidePanel({ doc, store, editor, editorState }: SidePanelProps) {
  const tool = editor.activeTool();
  const { activeLayerId } = editorState;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  const shapes = layer?.type === "vector" ? selectedShapes(layer, editorState.selection) : [];
  // Tek şekil seçiliyse onun renkleri, değilse yeni şekillerin renkleri gösterilir.
  const only = shapes.length === 1 ? shapes[0] : undefined;
  const style = only?.style ?? editorState.style;
  const fillRule = shapes[0]?.style.fillRule;

  const setStyle = (patch: Partial<ShapeStyle>, transaction?: string) =>
    editor.perform({ type: "style", patch, transaction });

  return (
    <aside className="side-panel">
      {layer && layer.type !== "vector" && tool.showsPoints !== false && (
        <p className="hint warn">
          {tool.label} aracı yalnızca vektör katmanında çalışır. Katmanın tamamını taşımak için
          Katman dönüştür (L) aracını kullanın.
        </p>
      )}

      <section>
        <h2>{shapes.length > 0 ? `Renk · ${shapes.length} şekil` : "Renk · yeni şekiller"}</h2>
        <div className="color-row">
          <ColorSwatch
            label="Dolgu"
            value={style.fill}
            onChange={(fill, tx) => setStyle({ fill }, tx)}
          />
          <ColorSwatch
            label="Çizgi"
            value={style.stroke}
            onChange={(stroke, tx) => setStyle({ stroke }, tx)}
          />
        </div>
        <div className="style-rows">
          <NumberField
            label="Kalınlık"
            value={style.strokeWidth}
            min={0}
            max={500}
            onCommit={(strokeWidth) => setStyle({ strokeWidth })}
          />
        </div>
        <div className="palette" role="group" aria-label="Palet">
          {PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              className="swatch"
              style={{ background: color }}
              title={`${color} · tıkla: dolgu, Shift+tıkla: çizgi`}
              aria-label={color}
              onClick={(e) => setStyle(e.shiftKey ? { stroke: color } : { fill: color })}
            />
          ))}
        </div>
      </section>

      <LayerPanel doc={doc} store={store} editor={editor} activeLayerId={activeLayerId} />
      {layer && (
        <LayerProperties
          doc={doc}
          store={store}
          layer={layer}
          resolved={editor.getScene().layers.find((l) => l.id === layer.id)}
          frame={editorState.frame}
          interpolation={editorState.interpolation}
        />
      )}

      {shapes.length > 0 && (
        <section>
          <h2>Şekil</h2>
          <div className="button-grid">
            {ORDER_BUTTONS.map(({ direction, label }) => (
              <button
                key={direction}
                type="button"
                onClick={() => editor.perform({ type: "order", direction })}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>Dolgu kuralı</span>
            <select
              value={fillRule}
              onChange={(e) => setStyle({ fillRule: e.target.value as FillRule })}
            >
              <option value="evenodd">Tek-çift (iç içe = delik)</option>
              <option value="nonzero">Sıfır değil (yöne bağlı)</option>
            </select>
          </label>
          <button
            type="button"
            className="wide"
            disabled={shapes.length < 2}
            title="Seçili şekilleri tek şekilde birleştirir; iç içe olanlar delik olur"
            onClick={() => editor.perform({ type: "combine" })}
          >
            Birleştir (delik aç)
          </button>
        </section>
      )}

      {editorState.selection.size > 0 && (
        <section>
          <h2>Noktalar · {editorState.selection.size} seçili</h2>
          <div className="button-grid">
            <button
              type="button"
              title="Kolları komşu noktalardan otomatik hesapla"
              onClick={() => editor.perform({ type: "smooth" })}
            >
              Yumuşat
            </button>
            <button
              type="button"
              title="Kolları kaldır, keskin köşe yap"
              onClick={() => editor.perform({ type: "sharpen" })}
            >
              Keskinleştir
            </button>
          </div>
        </section>
      )}
    </aside>
  );
}
