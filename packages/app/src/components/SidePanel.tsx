import {
  findLayer,
  flattenLayers,
  type DocumentStore,
  type KareDocument,
  type OrderDirection,
  type ShapeStyle,
} from "@kare/core";
import type { FillRule } from "@kare/geometry";
import { selectedShapes, type Editor, type EditorState } from "@kare/tools";
import { ColorField } from "./ColorField";
import { LayerPanel } from "./LayerPanel";
import { LayerProperties } from "./LayerProperties";
import { NumberField } from "./NumberField";

const PALETTE = [
  "#16171b",
  "#5f6368",
  "#9aa0a6",
  "#ffffff",
  "#e53935",
  "#fb8c00",
  "#ffc83d",
  "#7cb342",
  "#2e7d32",
  "#26a69a",
  "#29b6f6",
  "#3d74ff",
  "#3949ab",
  "#8e24aa",
  "#ec407a",
  "#8d6e63",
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

  const setStyle = (patch: Partial<ShapeStyle>) => editor.perform({ type: "style", patch });

  const allShapes = flattenLayers(doc.layers).flatMap(({ layer: l }) =>
    l.type === "vector" ? l.shapes : [],
  );
  const pointCount = allShapes.reduce(
    (sum, s) => sum + s.contours.reduce((n, c) => n + c.points.length, 0),
    0,
  );
  const { width, height, fps, duration } = doc.meta;

  return (
    <aside className="side-panel">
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

      <section>
        <h2>{tool.label}</h2>
        <p className="hint">{tool.hint}</p>
        {layer && layer.type !== "vector" && tool.showsPoints !== false && (
          <p className="hint warn">
            Bu araç yalnızca vektör katmanında çalışır. Katmanın tamamını taşımak için Katman
            dönüştür (L) aracını kullanın.
          </p>
        )}
      </section>

      <section>
        <h2>{shapes.length > 0 ? `Renk · ${shapes.length} şekil` : "Renk · yeni şekiller"}</h2>
        <div className="style-rows">
          <ColorField label="Dolgu" value={style.fill} onChange={(fill) => setStyle({ fill })} />
          <ColorField
            label="Çizgi"
            value={style.stroke}
            onChange={(stroke) => setStyle({ stroke })}
          />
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

      <section>
        <h2>Doküman</h2>
        <dl className="props">
          <dt>Boyut</dt>
          <dd>
            {width} × {height}
          </dd>
          <dt>FPS</dt>
          <dd>{fps}</dd>
          <dt>Süre</dt>
          <dd>
            {duration} kare ({(duration / fps).toFixed(1)} sn)
          </dd>
          <dt>Şekil / nokta</dt>
          <dd>
            {allShapes.length} / {pointCount}
          </dd>
        </dl>
      </section>
    </aside>
  );
}
