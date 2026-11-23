import {
  findLayer,
  isContainer,
  rigOf,
  type DocumentStore,
  type KareDocument,
  type Layer,
} from "@kare/core";
import {
  FILL_GAPS,
  MAX_POLYGON_SIDES,
  MIN_POLYGON_SIDES,
  type Editor,
  type EditorState,
  type FillGap,
} from "@kare/tools";
import { BindBar } from "./BindBar";
import { Icon } from "./Icon";
import { NumberField } from "./NumberField";
import { ScenesMenu } from "./ScenesMenu";

const FILL_GAP_LABELS: Record<FillGap, string> = {
  off: "Off",
  small: "Small",
  medium: "Medium",
  large: "Large",
};

function vectorLayersIn(layer: Layer): Layer[] {
  if (!isContainer(layer)) return layer.type === "vector" ? [layer] : [];
  return [...layer.children].reverse().flatMap(vectorLayersIn);
}

interface OptionsBarProps {
  /** Düzenlenen doküman ve depo (sembol ya da aksiyon düzenlenirken onun görünümü). */
  doc: KareDocument;
  store: DocumentStore;
  /** Asıl doküman ve depo: sahneler ana dokümana aittir. */
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

/**
 * Tuvalin üstündeki seçenek çubuğu (v2.1): solda etkin aracın adı, ayarları ve uyarıları (ayar
 * ya da uyarı yoksa kısa ipucu), sağda Scenes menüsü.
 */
export function OptionsBar({
  doc,
  store,
  mainDoc,
  mainStore,
  editor,
  editorState,
}: OptionsBarProps) {
  const tool = editor.activeTool();
  const { activeLayerId } = editorState;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);

  return (
    <div className="options-bar" role="toolbar" aria-label="Tool options">
      <div className="options-tool">
        <span className="options-tool-name">
          <Icon name={tool.id} size={16} />
          {tool.label}
        </span>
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
        {layer?.type !== "bone" &&
          (tool.id === "add-bone" ||
            tool.id === "manipulate-bones" ||
            tool.id === "bone-strength") && (
            <p className="hint warn">
              {tool.label} works on bone layers. Add one with + Bone in Layers, or select an
              existing bone layer.
            </p>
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
              Red points follow the selected bone fully, blue points not at all. Alt+paint lowers
              the weight.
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
                  To move the whole {layer.type === "group" ? "group" : "layer"}, use Transform
                  Layer (L).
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

        {layer?.type === "vector" &&
          (tool.id === "lasso" || tool.id === "select") &&
          (() => {
            const rig = rigOf(doc, layer.id);
            return rig ? (
              <BindBar
                store={store}
                editor={editor}
                editorState={editorState}
                layer={layer}
                rig={rig}
              />
            ) : null;
          })()}
        <span className="options-hint" title={tool.hint}>
          {tool.hint}
        </span>
      </div>
      <ScenesMenu doc={mainDoc} store={mainStore} editor={editor} />
    </div>
  );
}
