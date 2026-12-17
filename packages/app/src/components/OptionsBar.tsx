import {
  canGroupLayer,
  canMoveLayer,
  createBoneLayer,
  flattenLayers,
  nextLayerName,
  findLayer,
  isContainer,
  layerKeyFrame,
  rigOf,
  unboundRigLayers,
  type DocumentStore,
  type KareDocument,
  type Layer,
} from "@kare/core";
import {
  FILL_GAPS,
  isRasterBrushTool,
  MAX_POLYGON_SIDES,
  MAX_RASTER_SIZE,
  MIN_RASTER_SIZE,
  MIN_POLYGON_SIDES,
  PRESSURE_CURVES,
  hasOwnBrush,
  hasToolSize,
  rasterBrushOf,
  selectionBounds,
  type Editor,
  type EditorState,
  type FillGap,
  type LassoShape,
  type LiquifyMode,
  type PressureCurve,
} from "@kare/tools";
import { createLayerOps } from "../layerOps";
import { BindBar } from "./BindBar";
import { Icon } from "./Icon";
import { NumberField } from "./NumberField";
import { ScenesMenu } from "./ScenesMenu";
import { TransformFields, type TransformFieldGroup } from "./TransformFields";
import { DrawMeshFields, ToolSizeField, GradientTypeFields, PointWidthField } from "./ToolSettings";
import { ALL_STYLE_PARTS, StyleFields, selectedStyleShapes, type StylePart } from "./StyleFields";
import { BrushFields } from "./BrushFields";
import { PerspectiveOptions } from "./PerspectiveOptions";
import type { FloatingPanelId } from "./LayerPanels";
import { msg, t, translate } from "../i18n";

/**
 * Çizim araçlarının renk ve fırça alanları (v2.5): her araç yalnızca kullandığını gösterir.
 * Listede olmayan araçta (Line Width, Simplify, Erase…) hiçbiri çıkmaz.
 */
const TOOL_STYLE: Readonly<Record<string, readonly StylePart[]>> = {
  "add-point": ALL_STYLE_PARTS,
  pencil: ALL_STYLE_PARTS,
  rectangle: ALL_STYLE_PARTS,
  ellipse: ALL_STYLE_PARTS,
  triangle: ALL_STYLE_PARTS,
  polygon: ALL_STYLE_PARTS,
  blob: ["fill"],
  "paint-bucket": ["fill", "stroke", "width"],
};
/** Raster katmanda: boya fırçası çizgi rengiyle, boya kovası dolgu rengiyle boyar. */
const RASTER_STYLE: Readonly<Record<string, readonly StylePart[]>> = {
  "paint-brush": ["stroke", "brush"],
  "paint-bucket": ["fill"],
};
/** Şekil seçiliyken renk ve fırça alanlarını gösteren seçim araçları. */
const SELECTION_TOOLS = new Set(["select", "lasso"]);
/**
 * Noktaları göstermeyen ama bir vektör katmanının şekilleriyle çalışan araçlar (v2.10.1): uygun
 * olmayan katmanda öbürleri gibi uyarı gösterir (önceden sessizce hiçbir şey yapmıyorlardı).
 */
const VECTOR_TOOLS = new Set([
  "blob",
  "erase",
  "gradient",
  "hide-edge",
  "delete-edge",
  "magnet",
  "liquify",
]);

/** Liquify modları (v2.23): düğme adı ve açıklaması. */
const LIQUIFY_BUTTONS: { mode: LiquifyMode; label: string; title: string }[] = [
  {
    mode: "push",
    label: msg("Push"),
    title: msg("Push: the drawing moves along with the brush"),
  },
  {
    mode: "twirl",
    label: msg("Twirl"),
    title: msg("Twirl: turns the drawing under the brush (Alt: the other way)"),
  },
  {
    mode: "pinch",
    label: msg("Pinch"),
    title: msg("Pinch: draws the drawing in toward the brush (Alt: pushes it out, Bloat)"),
  },
];
/**
 * Katmanın kendisiyle de çalışan ya da kendi katman uyarısı olan araçlar: vektör katmanı uyarısı
 * göstermez (Rotate katmanı döndürür, Scale ölçekler; Warp Mesh warp katmanında çalışır, v2.16).
 */
const LAYER_TOOLS = new Set(["rotate", "scale", "warp-mesh", "draw-mesh"]);

/**
 * Araca göre seçenek çubuğundaki dönüşüm alanları (v2.5). Move aracında nokta seçiliyse
 * bunun yerine seçimin konumu gösterilir.
 */
const TOOL_TRANSFORM: Partial<
  Record<string, { groups: TransformFieldGroup[]; reset?: boolean; centerPivot?: boolean }>
> = {
  "transform-layer": { groups: ["move", "scale", "angle"], reset: true },
  move: { groups: ["move"] },
  rotate: { groups: ["angle"] },
  scale: { groups: ["scale"] },
  pivot: { groups: ["pivot"], centerPivot: true },
};

const round = (n: number) => Math.round(n * 1000) / 1000;

const boundsOfSelection = (editor: Editor, { activeLayerId, selection }: EditorState) => {
  const layer = editor.getScene().layers.find((l) => l.id === activeLayerId);
  return layer?.kind === "vector" ? selectionBounds(layer, selection) : null;
};

/**
 * Seçili noktaların (görünen konumlarının) kutusunun ortası, katman koordinatında; seçim yoksa
 * `null`. Move aracı bu konumu X/Y olarak gösterir; yazılan değer seçimi oraya taşır.
 */
function SelectionPosition({ editor, editorState }: { editor: Editor; editorState: EditorState }) {
  const box = boundsOfSelection(editor, editorState);
  if (!box) return null;
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const count = editorState.selection.size;
  return (
    <div
      className="prop-row transform-row"
      title={t(
        "Where the middle of the selected points is, in the layer's coordinates. Type a value to move them there.",
      )}
    >
      <span className="prop-label">
        {count === 1 ? t("{n} point", { n: count }) : t("{n} points", { n: count })}
      </span>
      <NumberField
        className="axis-field"
        label="X"
        value={round(center.x)}
        min={-100000}
        max={100000}
        live={false}
        onCommit={(x) => editor.perform({ type: "translate", dx: x - center.x, dy: 0 })}
      />
      <NumberField
        className="axis-field"
        label="Y"
        value={round(center.y)}
        min={-100000}
        max={100000}
        live={false}
        onCommit={(y) => editor.perform({ type: "translate", dx: 0, dy: y - center.y })}
      />
    </div>
  );
}

/** Scale aracında seçili noktaların eni ve boyu; yazılan değer seçimi merkezinden ölçekler. */
function SelectionSize({ editor, editorState }: { editor: Editor; editorState: EditorState }) {
  const box = boundsOfSelection(editor, editorState);
  if (!box || (box.width === 0 && box.height === 0)) return null;
  return (
    <div
      className="prop-row transform-row"
      title={t(
        "The width and height of the selected points, in the layer's units. Type a value to scale them around their center.",
      )}
    >
      <span className="prop-label">{t("Size")}</span>
      {box.width > 0 && (
        <NumberField
          className="axis-field"
          label="W"
          value={round(box.width)}
          min={0.01}
          max={100000}
          live={false}
          onCommit={(w) => editor.perform({ type: "scale", x: w / box.width, y: 1 })}
        />
      )}
      {box.height > 0 && (
        <NumberField
          className="axis-field"
          label="H"
          value={round(box.height)}
          min={0.01}
          max={100000}
          live={false}
          onCommit={(h) => editor.perform({ type: "scale", x: 1, y: h / box.height })}
        />
      )}
    </div>
  );
}

/** Simplify'ın gücü ve son tıklanan şeklin nokta sayıları (ADR 0087). */
function SimplifyFields({ editor, editorState }: { editor: Editor; editorState: EditorState }) {
  const { simplifyStrength: strength, simplified } = editorState;
  return (
    <div className="tool-options prop-row">
      <span
        className="prop-row"
        title={t(
          "How many points Simplify removes: low keeps more detail, high leaves fewer points. Change it after clicking a shape and the same shape updates ([ and ] change it too)",
        )}
      >
        <NumberField
          label={t("Strength")}
          value={strength}
          min={0}
          max={100}
          onCommit={(v) => editor.setSimplifyStrength(v)}
        />
        <input
          type="range"
          className="strength-slider"
          min={0}
          max={100}
          step={1}
          value={strength}
          aria-label={t("Simplify strength")}
          onChange={(e) => editor.setSimplifyStrength(Number(e.target.value))}
        />
      </span>
      <span className="prop-label" role="status">
        {simplified?.doc === editor.document()
          ? t("{before} → {after} points", { before: simplified.before, after: simplified.after })
          : t("Click a shape")}
      </span>
    </div>
  );
}

/** Lasso'nun seçim biçimleri (v2.5): ikon, ad ve kısa açıklama. */
const LASSO_SHAPE_BUTTONS: { shape: LassoShape; icon: string; label: string; title: string }[] = [
  {
    shape: "freehand",
    icon: "lasso",
    label: msg("Lasso"),
    title: msg("Lasso: drag a free-hand line around points"),
  },
  {
    shape: "rectangle",
    icon: "select-rectangle",
    label: msg("Rectangular"),
    title: msg("Rectangular: drag a box around points"),
  },
  {
    shape: "ellipse",
    icon: "select-ellipse",
    label: msg("Elliptical"),
    title: msg("Elliptical: drag an ellipse around points"),
  },
  {
    shape: "polygon",
    icon: "select-polygon",
    label: msg("Polygonal"),
    title: msg(
      "Polygonal: click the corners; click the first corner or press Enter to close, Backspace removes the last corner",
    ),
  },
];

const FILL_GAP_LABELS: Record<FillGap, string> = {
  off: msg("Off"),
  small: msg("Small"),
  medium: msg("Medium"),
  large: msg("Large"),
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
  /**
   * Tablet düzeninde (v2.10.1) katman ve ayarlar çekmecesinin düğmesi Scenes menüsünün sağında;
   * verilmezse (masaüstü) düğme yok.
   */
  layers?: { readonly open: boolean; readonly onToggle: () => void };
  /** Yüzen paneli açar (Fırçalar paneli). */
  onOpenPanel?: (id: FloatingPanelId) => void;
}

/**
 * Tuvalin üstündeki seçenek çubuğu (v2.1): solda etkin aracın adı, ayarları ve uyarıları (ayar
 * ya da uyarı yoksa kısa ipucu), sağda Scenes menüsü (tablette yanında Layers düğmesi).
 */
export function OptionsBar({
  doc,
  store,
  mainDoc,
  mainStore,
  editor,
  editorState,
  layers,
  onOpenPanel,
}: OptionsBarProps) {
  const tool = editor.activeTool();
  const { activeLayerId } = editorState;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  // Dönüşüm alanları (v2.5): Move aracında nokta seçiliyse seçimin konumu.
  const pointsSelected =
    (tool.id === "move" || tool.id === "scale") && editorState.selection.size > 0;
  const transformTool = TOOL_TRANSFORM[tool.id];
  const rasterTool = isRasterBrushTool(tool.id) ? tool.id : null;
  const showTransform = layer !== undefined && transformTool !== undefined && !pointsSelected;
  const keyFrame =
    editorState.actionId === null
      ? layerKeyFrame(doc, activeLayerId, editorState.frame)
      : editorState.frame;
  // Renk ve fırça (v2.5): çizim araçlarında; seçim araçlarında ve Gradient'te şekil seçiliyken.
  const shapesSelected = selectedStyleShapes(doc, editorState).length > 0;
  const styleParts: readonly StylePart[] =
    layer?.type === "raster"
      ? (RASTER_STYLE[tool.id] ?? [])
      : layer !== undefined && layer.type !== "vector"
        ? []
        : shapesSelected && SELECTION_TOOLS.has(tool.id)
          ? ALL_STYLE_PARTS
          : shapesSelected && tool.id === "gradient"
            ? ["fill"]
            : (TOOL_STYLE[tool.id] ?? []);
  const sizeTool =
    hasToolSize(tool.id) &&
    (tool.id === "paint-weights"
      ? paintableWeights(doc, layer)
      : layer?.type === (tool.id === "warp-mesh" ? "warp" : "vector"))
      ? tool.id
      : null;

  return (
    <div className="options-bar" role="toolbar" aria-label={t("Tool options")}>
      <div className="options-tool">
        {/* Aracın kullanımı (v2.5.1): çubukta yazı olarak değil, adının üzerine gelince. */}
        <span className="options-tool-name" title={translate(tool.hint)}>
          <Icon name={tool.id} size={16} />
          {translate(tool.label)}
        </span>
        {showTransform && (
          <div className="tool-options transform-fields">
            <TransformFields
              key={layer.id}
              doc={doc}
              store={store}
              layer={layer}
              resolved={editor.getScene().layers.find((l) => l.id === layer.id)}
              frame={keyFrame}
              interpolation={editorState.interpolation}
              groups={transformTool.groups}
              reset={transformTool.reset}
              centerPivot={transformTool.centerPivot}
            />
          </div>
        )}
        {pointsSelected && tool.id === "move" && (
          <SelectionPosition editor={editor} editorState={editorState} />
        )}
        {pointsSelected && tool.id === "scale" && (
          <SelectionSize editor={editor} editorState={editorState} />
        )}
        {tool.id === "line-width" && layer?.type === "vector" && (
          <PointWidthField layer={layer} editor={editor} editorState={editorState} />
        )}
        {sizeTool && (
          <ToolSizeField key={sizeTool} tool={sizeTool} editor={editor} editorState={editorState} />
        )}
        {tool.id === "gradient" && layer?.type === "vector" && (
          <GradientTypeFields shape={selectedStyleShapes(doc, editorState)[0]} editor={editor} />
        )}
        {tool.id === "simplify" && layer?.type === "vector" && (
          <SimplifyFields editor={editor} editorState={editorState} />
        )}
        {tool.id === "lasso" && (
          <div className="tool-options lasso-shapes" role="group" aria-label={t("Selection shape")}>
            {LASSO_SHAPE_BUTTONS.map((b) => (
              <button
                key={b.shape}
                type="button"
                className={`icon-button ${editorState.lassoShape === b.shape ? "active" : ""}`}
                aria-label={t(b.label)}
                aria-pressed={editorState.lassoShape === b.shape}
                title={t(b.title)}
                onClick={() => editor.setLassoShape(b.shape)}
              >
                <Icon name={b.icon} size={18} />
              </button>
            ))}
          </div>
        )}
        {tool.id === "liquify" && (
          <div className="tool-options" role="group" aria-label={t("Liquify mode")}>
            {LIQUIFY_BUTTONS.map((b) => (
              <button
                key={b.mode}
                type="button"
                className={editorState.liquifyMode === b.mode ? "active" : ""}
                aria-pressed={editorState.liquifyMode === b.mode}
                title={t(b.title)}
                onClick={() => editor.setLiquifyMode(b.mode)}
              >
                {t(b.label)}
              </button>
            ))}
          </div>
        )}
        {tool.id === "perspective" && (
          <PerspectiveOptions
            mainDoc={mainDoc}
            mainStore={mainStore}
            editor={editor}
            editorState={editorState}
          />
        )}
        {tool.id === "polygon" && (
          <div className="tool-options">
            <NumberField
              label={t("Sides")}
              value={editorState.polygonSides}
              min={MIN_POLYGON_SIDES}
              max={MAX_POLYGON_SIDES}
              onCommit={(sides) => editor.setPolygonSides(sides)}
            />
          </div>
        )}
        {/* Raster araçlarının fırça boyu: önceden yalnızca [ ve ] ile değişiyor, hiçbir yerde görünmüyordu. */}
        {rasterTool && layer?.type === "raster" && (
          <div
            className="tool-options prop-row"
            title={t("Brush size in the drawing's pixels ([ and ] change it too)")}
          >
            <NumberField
              label={t("Size")}
              value={editorState.rasterSizes[rasterTool]}
              min={MIN_RASTER_SIZE}
              max={MAX_RASTER_SIZE}
              onCommit={(size) => editor.setRasterSize(rasterTool, size)}
            />
          </div>
        )}
        {/* Silgi ve Smudge kendi fırçalarını seçebilir; seçmedilerse Boya Fırçası'nınki (v2.26). */}
        {hasOwnBrush(tool.id) && layer?.type === "raster" && (
          <div className="tool-options">
            <BrushFields
              doc={mainDoc}
              brush={rasterBrushOf(
                tool.id,
                editorState.style.brush,
                editorState.rasterBrushes[tool.id],
              )}
              width={editorState.rasterSizes[tool.id]}
              onChange={(patch, transaction) => {
                const own = hasOwnBrush(tool.id) ? tool.id : null;
                if (own && editorState.rasterBrushes[own] !== undefined && "brush" in patch) {
                  editor.setRasterBrush(own, patch.brush ?? null);
                } else editor.perform({ type: "style", patch, transaction });
              }}
              onOpenBrushes={onOpenPanel && (() => onOpenPanel("brushes"))}
            />
          </div>
        )}
        {tool.id === "smudge" && (
          <div
            className="tool-options prop-row"
            title={t(
              "How far the smudged color is carried: low leaves a short smear, high a long one",
            )}
          >
            <NumberField
              className="axis-field"
              label={t("Strength%")}
              value={Math.round(editorState.smudgeStrength * 100)}
              min={0}
              max={100}
              onCommit={(v) => editor.setSmudgeStrength(v / 100)}
            />
          </div>
        )}
        {tool.id === "paint-bucket" && (
          <div className="tool-options prop-row">
            <span className="prop-label">{t("Close gaps")}</span>
            <select
              className="prop-wide"
              value={editorState.fillGap}
              aria-label={t("Close gaps")}
              title={t(
                "When you click an empty area, gaps in the surrounding lines up to this size are closed",
              )}
              onChange={(e) => editor.setFillGap(e.target.value as FillGap)}
            >
              {FILL_GAPS.map((gap) => (
                <option key={gap} value={gap}>
                  {t(FILL_GAP_LABELS[gap])}
                </option>
              ))}
            </select>
          </div>
        )}
        {(tool.id === "pencil" || tool.id === "paint-brush") && (
          <PenFields editor={editor} editorState={editorState} fade={tool.id === "paint-brush"} />
        )}
        {/* Aracın kendi ayarlarından sonra renk ve fırça (v2.5). */}
        {styleParts.length > 0 && (
          <StyleFields
            doc={doc}
            mainDoc={mainDoc}
            mainStore={mainStore}
            editor={editor}
            editorState={editorState}
            parts={styleParts}
            onOpenBrushes={onOpenPanel && (() => onOpenPanel("brushes"))}
          />
        )}
        {layer?.type !== "raster" &&
          (tool.id === "paint-brush" || tool.id === "raster-eraser" || tool.id === "smudge") && (
            <p className="hint warn">
              {t(
                "{tool} works on raster layers. Add one with More layer types (+ ▾) ▸ Raster layer, or select an existing raster layer.",
                { tool: translate(tool.label) },
              )}
            </p>
          )}
        {layer?.type !== "bone" && BONE_TOOLS.has(tool.id) && (
          <BoneLayerHint
            doc={doc}
            store={store}
            editor={editor}
            layer={layer}
            toolLabel={translate(tool.label)}
          />
        )}
        {/* İskelette çizim yok (ADR 0085): kemikler döner ama hiçbir şey kımıldamaz. */}
        {layer?.type === "bone" &&
          layer.bones.length > 0 &&
          layer.children.length === 0 &&
          POSE_TOOLS.has(tool.id) && (
            <EmptyRigHint doc={doc} store={store} editor={editor} rigId={layer.id} />
          )}
        {/* İskeletteki bağsız çizimler (v2.16): kemikle gitmezler; seçince Bones bölümü bağlamayı önerir. */}
        {layer?.type === "bone" &&
          tool.id === "manipulate-bones" &&
          (() => {
            const unbound = unboundRigLayers(layer);
            if (unbound.length === 0) return null;
            return (
              <div className="hint warn">
                <p>
                  {unbound.length === 1
                    ? t(
                        "This drawing doesn't follow the bones yet. Select it to bind it under Bones:",
                      )
                    : t(
                        "These drawings don't follow the bones yet. Select one to bind it under Bones:",
                      )}
                </p>
                <div className="hint-layers">
                  {unbound.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => editor.setActiveLayer(child.id)}
                    >
                      {child.name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        {tool.id === "draw-mesh" && (
          <DrawMeshFields doc={doc} layer={layer} editor={editor} editorState={editorState} />
        )}
        {tool.id === "warp-mesh" && layer?.type !== "warp" && (
          <p className="hint warn">
            {t(
              "Warp Mesh works on warp layers. Draw lines over a picture with Draw Mesh, choose More layer types (+ ▾) ▸ Warp under the layer list for an even grid, or select an existing warp layer.",
            )}
          </p>
        )}
        {tool.id === "paint-weights" &&
          (!paintableWeights(doc, layer) ? (
            <p className="hint warn">
              {t(
                "Paint Weights works on a vector layer inside a bone layer, or on an image bound to the bones as Flexible (bends). Select one first.",
              )}
            </p>
          ) : editorState.selectedBoneId === null ? (
            <p className="hint warn">
              {t(
                "Ctrl+click a bone, or pick one under Weights below, to choose whose weights to paint.",
              )}
            </p>
          ) : null)}
        {layer?.type === "vector" &&
          (layer.text || layer.note) &&
          (tool.showsPoints !== false || VECTOR_TOOLS.has(tool.id)) &&
          !LAYER_TOOLS.has(tool.id) &&
          !["select", "move", "text"].includes(tool.id) && (
            <p className="hint warn">
              {layer.note
                ? t(
                    "A note layer holds only its note. To draw, select a vector layer or add one with the New vector layer button in Layers.",
                  )
                : t(
                    "A text layer holds only its text. To draw, select a vector layer or add one with the New vector layer button in Layers.",
                  )}
            </p>
          )}
        {layer &&
          layer.type !== "vector" &&
          !(layer.type === "raster" && tool.id === "paint-bucket") &&
          (tool.showsPoints !== false || VECTOR_TOOLS.has(tool.id)) &&
          !LAYER_TOOLS.has(tool.id) && (
            <div className="hint warn">
              {isContainer(layer) && vectorLayersIn(layer).length > 0 ? (
                <>
                  <p>
                    {t(
                      "{tool} edits the shapes of one vector layer. Pick the layer inside {layer}:",
                      {
                        tool: translate(tool.label),
                        layer: layer.name,
                      },
                    )}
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
                </>
              ) : (
                <p>
                  {t(
                    "{tool} tool only works on vector layers. To move the whole layer, use the Transform Layer (L) tool.",
                    { tool: translate(tool.label) },
                  )}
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
      </div>
      <ScenesMenu doc={mainDoc} store={mainStore} editor={editor} />
      {layers && (
        <button
          type="button"
          className="icon-button options-layers"
          aria-label={t("Layers and settings")}
          aria-pressed={layers.open}
          title={t("Layers and settings")}
          onClick={layers.onToggle}
        >
          <Icon name="layers" size={22} />
        </button>
      )}
    </div>
  );
}

/** Yalnızca kemik katmanında çalışan araçlar. */
const BONE_TOOLS: ReadonlySet<string> = new Set([
  "add-bone",
  "manipulate-bones",
  "translate-bone",
  "scale-bone",
  "bone-strength",
]);
const POSE_TOOLS: ReadonlySet<string> = new Set([
  "manipulate-bones",
  "translate-bone",
  "scale-bone",
]);

interface RigHintProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
}

/** Kemik aracı seçili ama etkin katman iskelet değil: iskelete geç ya da yeni iskelet kur. */
function BoneLayerHint({
  doc,
  store,
  editor,
  layer,
  toolLabel,
}: RigHintProps & { layer: Layer | undefined; toolLabel: string }) {
  const rigs = flattenLayers(doc.layers).flatMap((e) => (e.layer.type === "bone" ? [e.layer] : []));
  const own = layer && rigOf(doc, layer.id);
  const shown = own ? [own] : rigs;
  return (
    <div className="hint warn">
      <p>
        {shown.length > 0
          ? t("{tool} works on a bone layer. Go to:", { tool: toolLabel })
          : t("{tool} works on a bone layer. This project has none yet:", { tool: toolLabel })}
      </p>
      <div className="hint-layers">
        {shown.map((rig) => (
          <button key={rig.id} type="button" onClick={() => editor.setActiveLayer(rig.id)}>
            {rig.name}
          </button>
        ))}
        {!own && layer && canGroupLayer(doc, layer.id) && (
          <button
            type="button"
            title={t("Makes a bone layer around this drawing, so its bones can move it")}
            onClick={() => createLayerOps(store, editor).putInBoneLayer(null, false)}
          >
            {t('New bone layer for "{name}"', { name: layer.name })}
          </button>
        )}
        {!own && !layer && (
          <button
            type="button"
            onClick={() => {
              const ops = createLayerOps(store, editor);
              ops.insert(
                ops.centered(
                  createBoneLayer(nextLayerName(store.getState().doc.layers, "Skeleton")),
                ),
              );
            }}
          >
            {t("New bone layer")}
          </button>
        )}
      </div>
    </div>
  );
}

/** İskeletin içine konabilecek çizimler; tıklanan içeri alınır ve kemiklerle bükülür. */
function EmptyRigHint({ doc, store, editor, rigId }: RigHintProps & { rigId: string }) {
  const drawings = flattenLayers(doc.layers).flatMap(({ layer }) => {
    const drawn =
      (layer.type === "vector" && layer.shapes.length > 0) ||
      layer.type === "image" ||
      layer.type === "raster";
    return drawn && !rigOf(doc, layer.id) && canMoveLayer(doc, layer.id, rigId, "into")
      ? [layer]
      : [];
  });
  if (drawings.length === 0) return null;
  return (
    <div className="hint warn">
      <p>{t("Nothing is inside this skeleton, so its bones move nothing. Put in and bind:")}</p>
      <div className="hint-layers">
        {drawings.slice(0, 6).map((drawing) => (
          <button
            key={drawing.id}
            type="button"
            onClick={() => {
              editor.setActiveLayer(drawing.id);
              createLayerOps(store, editor).putInBoneLayer(rigId, true);
              editor.setActiveLayer(rigId);
            }}
          >
            {drawing.name}
          </button>
        ))}
      </div>
    </div>
  );
}

const PRESSURE_LABELS: Record<PressureCurve, { label: string; title: string }> = {
  soft: { label: msg("Soft"), title: msg("A light touch already draws a thick line") },
  medium: { label: msg("Medium"), title: msg("Line width follows pen pressure evenly") },
  firm: {
    label: msg("Firm"),
    title: msg("Press harder for a thick line; light strokes stay thin"),
  },
};

/**
 * Kalem ayarları (v2.9): basınç eğrisi ve yatıklık. Yalnızca kalemle çizerken etkilidir; tercih
 * olarak saklanır.
 */
function PenFields({
  editor,
  editorState,
  fade,
}: {
  editor: Editor;
  editorState: EditorState;
  /** Boya fırçası: basınç koyuluğu da değiştirebilir. */
  fade: boolean;
}) {
  const { pen } = editorState;
  return (
    <div className="tool-options prop-row" role="group" aria-label={t("Pen")}>
      <span className="prop-label" title={t("How pen pressure changes the line width")}>
        {t("Pressure")}
      </span>
      <select
        value={pen.pressure}
        aria-label={t("Pen pressure")}
        title={t(PRESSURE_LABELS[pen.pressure].title)}
        onChange={(e) => editor.setPen({ ...pen, pressure: e.target.value as PressureCurve })}
      >
        {PRESSURE_CURVES.map((curve) => (
          <option key={curve} value={curve} title={t(PRESSURE_LABELS[curve].title)}>
            {t(PRESSURE_LABELS[curve].label)}
          </option>
        ))}
      </select>
      <label
        className="check-row"
        title={t("Tilting the pen makes the line wider, like drawing with the side of a pencil")}
      >
        <input
          type="checkbox"
          checked={pen.tilt}
          onChange={(e) => editor.setPen({ ...pen, tilt: e.target.checked })}
        />
        {t("Tilt")}
      </label>
      {fade && (
        <label
          className="check-row"
          title={t("A light touch of the pen makes the line fainter, like a real pencil")}
        >
          <input
            type="checkbox"
            checked={pen.fade}
            onChange={(e) => editor.setPen({ ...pen, fade: e.target.checked })}
          />
          {t("Fade")}
        </label>
      )}
      <span
        title={t(
          "Steadies the line (0–100): it follows the pointer like on a string, so a shaky hand draws smooth strokes. 0 is off",
        )}
      >
        <NumberField
          label={t("Smoothing")}
          value={Math.round(pen.smoothing * 100)}
          min={0}
          max={100}
          onCommit={(v) => editor.setPen({ ...pen, smoothing: v / 100 })}
        />
      </span>
    </div>
  );
}

/**
 * Paint Weights bu katmanda çalışır mı: kemik katmanının içindeki vektör katmanı ya da
 * (v2.14) kemiklere esnek bağlı resim/raster katmanı.
 */
function paintableWeights(doc: KareDocument, layer: Layer | undefined): boolean {
  if (!layer) return false;
  const rig = rigOf(doc, layer.id);
  if (!rig) return false;
  if (layer.type === "vector") return true;
  return (
    (layer.type === "image" || layer.type === "raster") &&
    rig.flexiBindings?.[layer.id] !== undefined
  );
}
