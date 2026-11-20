import {
  addTexture,
  defaultGradient,
  findLayer,
  isContainer,
  layerKeyFrame,
  parentSwitch,
  rigOf,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type OrderDirection,
  type ShapeStyle,
} from "@kare/core";
import type { FillRule } from "@kare/geometry";
import {
  FILL_GAPS,
  MAX_POLYGON_SIDES,
  MIN_POLYGON_SIDES,
  selectedShapes,
  type Editor,
  type EditorState,
  type FillGap,
} from "@kare/tools";

const FILL_GAP_LABELS: Record<FillGap, string> = {
  off: "Off",
  small: "Small",
  medium: "Medium",
  large: "Large",
};
import { ActionsPanel } from "./ActionsPanel";
import { BindingPanel } from "./BindingPanel";
import { BrushFields } from "./BrushFields";
import { BonePanel } from "./BonePanel";
import { ColorSwatch } from "./ColorPicker";
import type { FillOptions } from "./FillEditor";
import { readTextureFile } from "../brushImport";
import { useRef } from "react";
import { DialsPanel } from "./DialsPanel";
import { CameraPanel } from "./CameraPanel";
import { CompsPanel } from "./CompsPanel";
import { showAlert } from "./ConfirmDialog";
import { LayerPanel } from "./LayerPanel";
import { LayerProperties } from "./LayerProperties";
import { PanelSection } from "./PanelSection";
import { ShapeTweenPanel } from "./ShapeTweenPanel";
import { RasterPanel } from "./RasterPanel";
import { SymbolsPanel } from "./SymbolsPanel";
import { ScenesPanel } from "./ScenesPanel";
import { PosesPanel } from "./PosesPanel";
import { NotePanel } from "./NotePanel";
import { TextPanel } from "./TextPanel";
import { SwitchPanel } from "./SwitchPanel";
import { WarpPanel } from "./WarpPanel";
import { NumberField } from "./NumberField";

const ORDER_BUTTONS: { direction: OrderDirection; label: string }[] = [
  { direction: "front", label: "To front" },
  { direction: "forward", label: "Forward" },
  { direction: "backward", label: "Backward" },
  { direction: "back", label: "To back" },
];

interface SidePanelProps {
  /** Düzenlenen doküman ve depo (aksiyon düzenlenirken aksiyon görünümü). */
  doc: KareDocument;
  store: DocumentStore;
  /** Asıl doküman ve depo: aksiyon listesi ve kadranlar bunlarla çalışır. */
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  editor: Editor;
  editorState: EditorState;
  /** Kare kare: etkin switch'e bu karede çizim ekle. */
  onAddDrawing: (copyCurrent: boolean) => void;
}

export function SidePanel({
  doc,
  store,
  mainDoc,
  mainStore,
  editor,
  editorState,
  onAddDrawing,
}: SidePanelProps) {
  const tool = editor.activeTool();
  const { activeLayerId } = editorState;
  // Katman zamanı kaydırılmışsa anahtarlar etkin katmanın kendi karesine yazılır.
  const keyFrame =
    editorState.actionId === null
      ? layerKeyFrame(doc, activeLayerId, editorState.frame)
      : editorState.frame;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  const shapes = layer?.type === "vector" ? selectedShapes(layer, editorState.selection) : [];
  // Tek şekil seçiliyse onun renkleri, değilse yeni şekillerin renkleri gösterilir.
  const only = shapes.length === 1 ? shapes[0] : undefined;
  // Canlanan renkler ve kalınlık bu karedeki halleriyle gösterilir.
  const shown = only && editor.getScene().layers.find((l) => l.id === activeLayerId);
  const animated =
    shown?.kind === "vector" ? shown.shapes.find((s) => s.id === only?.id)?.style : undefined;
  const style = animated ?? only?.style ?? editorState.style;
  const fillRule = shapes[0]?.style.fillRule;
  const wobble = shapes[0]?.style.wobble;
  // Çizgi açılması bu karedeki (canlanmış) haliyle.
  const exposure: Partial<ShapeStyle> = animated ?? shapes[0]?.style ?? {};

  const setStyle = (patch: Partial<ShapeStyle>, transaction?: string) =>
    editor.perform({ type: "style", patch, transaction });

  // Gradyan ve doku: seçili şekiller için (yeni şekillerin rengi yalnızca düz renk).
  const textureInput = useRef<HTMLInputElement>(null);
  const first = shapes[0];
  const shapeStyle = animated ?? first?.style;
  /** Gradyan/doku verilen şeklin dolgusu yoksa ilk durağın rengi yedek dolgu olur. */
  const withFallback = (color: string | undefined) =>
    style.fill === null && color ? { fill: color } : {};
  const fillOptions: FillOptions = {
    gradient: shapeStyle?.fillGradient,
    texture: shapeStyle?.fillTexture,
    textures: mainDoc.textures ?? [],
    enabled: shapes.length > 0,
    makeGradient: (type) =>
      first
        ? defaultGradient(first, type, style.fill ?? editorState.style.fill ?? "#000000")
        : { type, from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, stops: [] },
    onGradient: (fillGradient, tx) =>
      setStyle({ fillGradient, ...withFallback(fillGradient?.stops[0]?.color) }, tx),
    onTexture: (fillTexture, tx) => setStyle({ fillTexture, ...withFallback("#ffffff") }, tx),
    onImportTexture: () => textureInput.current?.click(),
  };
  const importTexture = async (file: File) => {
    try {
      const texture = await readTextureFile(file);
      mainStore.execute(addTexture(mainStore.getState().doc, texture));
      setStyle({
        fillTexture: { textureId: texture.id, scale: 1, angle: 0 },
        ...withFallback("#ffffff"),
      });
    } catch {
      void showAlert("Couldn't open the image. Choose a PNG, JPEG, WebP or GIF file.");
    }
  };

  return (
    <aside className="side-panel">
      {tool.id === "polygon" && (
        <div className="tool-options">
          <NumberField
            label="Sides"
            value={editorState.polygonSides}
            min={MIN_POLYGON_SIDES}
            max={MAX_POLYGON_SIDES}
            onCommit={(sides) => editor.setPolygonSides(sides)}
          />
        </div>
      )}
      {tool.id === "paint-bucket" && (
        <div className="tool-options prop-row">
          <span className="prop-label">Close gaps</span>
          <select
            className="prop-wide"
            value={editorState.fillGap}
            aria-label="Close gaps"
            title="When you click an empty area, gaps in the surrounding lines up to this size are closed"
            onChange={(e) => editor.setFillGap(e.target.value as FillGap)}
          >
            {FILL_GAPS.map((gap) => (
              <option key={gap} value={gap}>
                {FILL_GAP_LABELS[gap]}
              </option>
            ))}
          </select>
        </div>
      )}
      {layer?.type !== "raster" && (tool.id === "paint-brush" || tool.id === "raster-eraser") && (
        <p className="hint warn">
          {tool.label} works on raster layers. Add one with More layer types (+ ▾) ▸ Raster layer,
          or select an existing raster layer.
        </p>
      )}
      {layer?.type === "raster" && (
        <RasterPanel doc={doc} store={store} layer={layer} frame={keyFrame} />
      )}
      {layer?.type !== "bone" &&
        (tool.id === "add-bone" ||
          tool.id === "manipulate-bones" ||
          tool.id === "bone-strength") && (
          <p className="hint warn">
            {tool.label} works on bone layers. Add one with + Bone in Layers, or select an existing
            bone layer.
          </p>
        )}
      {tool.id === "camera" && (
        <CameraPanel
          doc={mainDoc}
          store={mainStore}
          frame={editorState.frame}
          interpolation={editorState.interpolation}
          editingAction={editorState.actionId !== null}
        />
      )}
      {tool.id === "warp-mesh" && layer?.type !== "warp" && (
        <p className="hint warn">
          Warp Mesh works on warp layers. Select a layer and choose More layer types (+ ▾) ▸ Warp
          under the layer list to wrap it in a mesh, or select an existing warp layer.
        </p>
      )}
      {tool.id === "paint-weights" &&
        (layer?.type !== "vector" || !rigOf(doc, layer.id) ? (
          <p className="hint warn">
            Paint Weights works on a vector layer inside a bone layer. Select a drawing in a bone
            layer first.
          </p>
        ) : editorState.selectedBoneId === null ? (
          <p className="hint warn">
            Ctrl+click a bone, or pick one under Weights below, to choose whose weights to paint.
          </p>
        ) : (
          <p className="hint">
            Red points follow the selected bone fully, blue points not at all. Alt+paint lowers the
            weight.
          </p>
        ))}
      {layer?.type === "vector" &&
        (layer.text || layer.note) &&
        tool.showsPoints !== false &&
        !["select", "move", "text"].includes(tool.id) && (
          <p className="hint warn">
            {layer.note ? "A note layer" : "A text layer"} holds only its{" "}
            {layer.note ? "note" : "text"}. To draw, select a vector layer or add one with the New
            vector layer button in Layers.
          </p>
        )}
      {layer && layer.type !== "vector" && tool.showsPoints !== false && (
        <div className="hint warn">
          {isContainer(layer) && vectorLayersIn(layer).length > 0 ? (
            <>
              <p>
                {tool.label} edits the shapes of one vector layer. Pick the layer inside{" "}
                {layer.name}:
              </p>
              <div className="hint-layers">
                {vectorLayersIn(layer).map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => editor.setActiveLayer(child.id)}
                  >
                    {child.name}
                  </button>
                ))}
              </div>
              <p>
                To move the whole {layer.type === "group" ? "group" : "layer"}, use Transform Layer
                (L).
              </p>
            </>
          ) : (
            <p>
              {tool.label} tool only works on vector layers. To move the whole layer, use the
              Transform Layer (L) tool.
            </p>
          )}
        </div>
      )}

      <PanelSection
        id="color"
        title={
          shapes.length > 0
            ? `Color · ${shapes.length} ${shapes.length === 1 ? "shape" : "shapes"}`
            : "Color · new shapes"
        }
      >
        <div className="color-row">
          <ColorSwatch
            label="Fill"
            value={style.fill}
            onChange={(fill, tx) => setStyle({ fill }, tx)}
            fill={fillOptions}
          />
          <input
            ref={textureInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importTexture(file);
            }}
          />
          <ColorSwatch
            label="Stroke"
            value={style.stroke}
            onChange={(stroke, tx) => setStyle({ stroke }, tx)}
          />
        </div>
        <div className="style-rows">
          <NumberField
            label="Width"
            value={style.strokeWidth}
            min={0}
            max={500}
            onCommit={(strokeWidth, tx) => setStyle({ strokeWidth }, tx)}
          />
        </div>
        <BrushFields
          doc={mainDoc}
          store={mainStore}
          brush={style.brush}
          color={style.stroke}
          width={style.strokeWidth}
          onChange={(patch, tx) => setStyle(patch, tx)}
        />
      </PanelSection>

      <LayerPanel doc={doc} store={store} editor={editor} activeLayerId={activeLayerId} />
      {/* Katman ayarları hemen katman listesinin altında; aksiyonlar ve kadranlar onun altında. */}
      {layer && (
        <LayerProperties
          doc={doc}
          store={store}
          layer={layer}
          resolved={editor.getScene().layers.find((l) => l.id === layer.id)}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
      )}
      <ScenesPanel doc={mainDoc} store={mainStore} editor={editor} />
      {/* Katman düzenleri ana dokümana aittir; aksiyon düzenlerken gizli. */}
      {editorState.actionId === null && <CompsPanel doc={mainDoc} store={mainStore} />}
      {editorState.actionId === null && (
        <DialsPanel
          doc={mainDoc}
          store={mainStore}
          scene={editor.getScene()}
          frame={editorState.frame}
          interpolation={editorState.interpolation}
        />
      )}
      <SymbolsPanel
        doc={mainDoc}
        store={mainStore}
        editor={editor}
        editorState={editorState}
        layer={layer}
      />
      {/* Aksiyonlar ana dokümanın kemiklerine aittir; sembol düzenlerken gizli. */}
      {editorState.symbolId === null && (
        <ActionsPanel doc={mainDoc} store={mainStore} editor={editor} editorState={editorState} />
      )}
      {(() => {
        const rig = layer && rigOf(doc, layer.id);
        return (
          layer &&
          rig && (
            <BindingPanel
              doc={doc}
              store={store}
              editor={editor}
              layer={layer}
              rig={rig}
              selection={editorState.selection}
              selectedBoneId={editorState.selectedBoneId}
            />
          )
        );
      })()}
      {(() => {
        const switchLayer =
          layer?.type === "switch" ? layer : layer ? parentSwitch(doc, layer.id) : null;
        return (
          switchLayer && (
            <SwitchPanel
              doc={doc}
              store={store}
              editor={editor}
              layer={switchLayer}
              frame={keyFrame}
              onAddDrawing={onAddDrawing}
            />
          )
        );
      })()}
      {layer?.type === "warp" && (
        <WarpPanel
          store={store}
          mainDoc={mainDoc}
          mainStore={mainStore}
          layer={layer}
          selection={editorState.selection}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
      )}
      {layer?.type === "vector" && layer.text && (
        <TextPanel
          doc={doc}
          store={store}
          layer={{ ...layer, text: layer.text }}
          reveal={(() => {
            const resolved = editor.getScene().layers.find((l) => l.id === layer.id);
            return resolved?.kind === "vector" ? (resolved.text?.reveal ?? 1) : 1;
          })()}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
      )}
      {layer?.type === "vector" && layer.note && (
        <NotePanel store={store} layer={{ ...layer, note: layer.note }} />
      )}
      {layer?.type === "bone" && (
        <BonePanel
          doc={doc}
          store={store}
          editor={editor}
          layer={layer}
          resolved={(() => {
            const resolved = editor.getScene().layers.find((l) => l.id === layer.id);
            return resolved?.kind === "bone" ? resolved : undefined;
          })()}
          selectedBoneId={editorState.selectedBoneId}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
      )}
      {layer?.type === "bone" && (
        <PosesPanel
          doc={doc}
          store={store}
          layer={layer}
          resolved={(() => {
            const resolved = editor.getScene().layers.find((l) => l.id === layer.id);
            return resolved?.kind === "bone" ? resolved : undefined;
          })()}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
      )}

      {layer?.type === "vector" && shapes.length === 2 && (
        <ShapeTweenPanel
          key={shapes.map((s) => s.id).join()}
          doc={doc}
          store={store}
          layer={layer}
          shapes={shapes}
          frame={keyFrame}
          interpolation={editorState.interpolation}
          onDone={() => editor.clearSelection()}
        />
      )}
      {shapes.length > 0 && (
        <PanelSection id="shape" title="Shape">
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
            <span>Fill rule</span>
            <select
              value={fillRule}
              onChange={(e) => setStyle({ fillRule: e.target.value as FillRule })}
            >
              <option value="evenodd">Even-odd (nested = hole)</option>
              <option value="nonzero">Nonzero (direction-based)</option>
            </select>
          </label>
          <button
            type="button"
            className="wide"
            disabled={shapes.length < 2}
            title="Combines the selected shapes into one; nested ones become holes"
            onClick={() => editor.perform({ type: "combine" })}
          >
            Combine (cut holes)
          </button>
          <div
            className="prop-row"
            title="Wobble makes the points jitter a little, like a hand-drawn line that boils. Every N frames sets how often it changes; 0 turns it off."
          >
            <span className="prop-label">Wobble</span>
            <NumberField
              className="axis-field"
              label="Amount"
              value={wobble?.amount ?? 0}
              min={0}
              max={1000}
              onCommit={(amount, tx) =>
                setStyle(
                  { wobble: amount > 0 ? { amount, every: wobble?.every ?? 2 } : undefined },
                  tx,
                )
              }
            />
            <NumberField
              className="axis-field"
              label="Every"
              value={wobble?.every ?? 2}
              min={1}
              max={240}
              onCommit={(every, tx) =>
                setStyle({ wobble: { amount: wobble?.amount ?? 3, every: Math.round(every) } }, tx)
              }
            />
          </div>
          <div
            className="prop-row"
            title="Line exposure draws only part of the line, from Start to End along its length: animate End from 0% to 100% to draw the line on. The fill is not affected."
          >
            <span className="prop-label">Exposure</span>
            <NumberField
              className="axis-field"
              label="Start %"
              value={Math.round((exposure.strokeStart ?? 0) * 1000) / 10}
              min={0}
              max={100}
              onCommit={(value, tx) => setStyle({ strokeStart: value / 100 }, tx)}
            />
            <NumberField
              className="axis-field"
              label="End %"
              value={Math.round((exposure.strokeEnd ?? 1) * 1000) / 10}
              min={0}
              max={100}
              onCommit={(value, tx) => setStyle({ strokeEnd: value / 100 }, tx)}
            />
          </div>
        </PanelSection>
      )}

      {editorState.selection.size > 0 && (
        <PanelSection id="points" title={`Points · ${editorState.selection.size} selected`}>
          <div className="button-grid">
            <button
              type="button"
              title="Compute handles automatically from neighboring points"
              onClick={() => editor.perform({ type: "smooth" })}
            >
              Smooth
            </button>
            <button
              type="button"
              title="Remove handles and make a sharp corner"
              onClick={() => editor.perform({ type: "sharpen" })}
            >
              Sharpen
            </button>
          </div>
        </PanelSection>
      )}
    </aside>
  );
}

/** Kabın içindeki vektör katmanları, katman listesindeki sırayla (üstteki önce). */
function vectorLayersIn(layer: Layer): Layer[] {
  if (!isContainer(layer)) return layer.type === "vector" ? [layer] : [];
  return [...layer.children].reverse().flatMap(vectorLayersIn);
}
