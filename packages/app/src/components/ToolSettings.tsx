import {
  locateLayer,
  pointWidth,
  setPointWidths,
  startWarpNet,
  type KareDocument,
  type Layer,
  type Shape,
  type VectorLayer,
} from "@kare/core";
import { TOOL_SIZES, type Editor, type EditorState, type ToolSizeId } from "@kare/tools";
import { t } from "../i18n";
import { NumberField } from "./NumberField";
import { confirmMeshChange } from "./WarpPanel";

// Seçenek çubuğunda araçların kendi ayarları: fırça boyu, yumuşak seçim, nokta kalınlığı ve
// gradyan türü.

/** Kaydırıcının sonu: daha büyük boylar sayı alanına yazılır ya da ] ile büyütülür. */
const SLIDER_MAX = 400;

/** Fırça boyu ya da yumuşak seçim yarıçapı (önceden yalnızca [ ve ] ile değişiyordu). */
export function ToolSizeField({
  tool,
  editor,
  editorState,
}: {
  readonly tool: ToolSizeId;
  readonly editor: Editor;
  readonly editorState: EditorState;
}) {
  const { min, max, soft } = TOOL_SIZES[tool];
  const size = editorState.toolSizes[tool];
  const from = soft ? 0 : min;
  return (
    <div
      className="tool-options prop-row"
      title={
        soft
          ? t(
              "Soft selection: points this close to the selected ones follow, less the farther away they are. 0 turns it off ([ and ] change it too)",
            )
          : t(
              "Brush size in screen pixels; the circle on the canvas shows it ([ and ] change it too)",
            )
      }
    >
      <NumberField
        label={soft ? t("Soft radius") : t("Size")}
        value={size}
        min={from}
        max={max}
        live={!soft}
        onCommit={(next) => editor.setToolSize(tool, next)}
      />
      <input
        type="range"
        className="strength-slider"
        min={from}
        max={Math.min(max, SLIDER_MAX)}
        step={1}
        value={Math.min(size, SLIDER_MAX)}
        aria-label={soft ? t("Soft selection radius") : t("Brush size")}
        onChange={(e) => {
          const next = Number(e.target.value);
          // Yumuşak seçimin en küçük yarıçapının yarısından azı kapatır.
          editor.setToolSize(tool, soft && next < min / 2 ? 0 : next);
        }}
      />
    </div>
  );
}

/** Line Width aracında seçili noktaların kalınlığı, çizginin kalınlığına göre yüzde. */
export function PointWidthField({
  layer,
  editor,
  editorState,
}: {
  readonly layer: VectorLayer;
  readonly editor: Editor;
  readonly editorState: EditorState;
}) {
  const points = layer.shapes
    .flatMap((s) => s.contours.flatMap((c) => c.points))
    .filter((p) => editorState.selection.has(p.id));
  const first = points[0];
  if (!first) return <span className="prop-label">{t("Drag a point, or click to select it")}</span>;
  return (
    <div
      className="tool-options prop-row"
      title={t("Thickness of the line at the selected points; 100% is the shape's own Width")}
    >
      <NumberField
        key={first.id}
        label={t("Thickness %")}
        value={Math.round(pointWidth(first) * 100)}
        min={0}
        max={2000}
        onCommit={(percent, transaction) =>
          editor.execute(
            setPointWidths(
              editor.document(),
              layer.id,
              new Map(points.map((p) => [p.id, percent / 100])),
            ),
            transaction,
          )
        }
      />
    </div>
  );
}

/** Gradient aracında tıklanan şeklin gradyan türü; renkleri yanındaki Fill kutusunda. */
export function GradientTypeFields({
  shape,
  editor,
}: {
  readonly shape: Shape | undefined;
  readonly editor: Editor;
}) {
  const gradient = shape?.style.fillGradient;
  if (!gradient) return <span className="prop-label">{t("Drag across a shape")}</span>;
  const types = [
    { type: "linear", label: t("Linear") },
    { type: "radial", label: t("Radial") },
  ] as const;
  return (
    <div className="tool-options" role="group" aria-label={t("Gradient type")}>
      {types.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          className={gradient.type === type ? "active" : ""}
          aria-pressed={gradient.type === type}
          onClick={() =>
            editor.perform({ type: "style", patch: { fillGradient: { ...gradient, type } } })
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Draw Mesh: sıradaki adım ve hazır ağı bükmeye geçiş. */
export function DrawMeshFields({
  doc,
  layer,
  editor,
  editorState,
}: {
  readonly doc: KareDocument;
  readonly layer: Layer | undefined;
  readonly editor: Editor;
  readonly editorState: EditorState;
}) {
  if (!layer) return <p className="hint warn">{t("Select the picture to draw a mesh over.")}</p>;
  if (editorState.frame !== 0 || editorState.actionId !== null) {
    return (
      <div className="hint warn">
        <p>
          {editorState.actionId === null
            ? t("The mesh is drawn on frame 0, the setup frame.")
            : t("Finish editing the action first; the mesh is drawn on frame 0.")}
        </p>
        {editorState.actionId === null && (
          <button type="button" onClick={() => editor.setFrame(0)}>
            {t("Go to frame 0")}
          </button>
        )}
      </div>
    );
  }
  const parent = layer.type === "warp" ? layer : locateLayer(doc.layers, layer.id)?.parent;
  const warp = parent?.type === "warp" && (parent === layer || parent.mesh.net) ? parent : null;
  if (warp && !warp.mesh.net) {
    return (
      <div className="hint warn">
        <p>{t("This warp layer has an even grid.")}</p>
        <button
          type="button"
          onClick={() =>
            void confirmMeshChange(editor.document(), warp).then((yes) => {
              if (yes) editor.execute(startWarpNet(editor.document(), warp.id));
            })
          }
        >
          {t("Draw a mesh instead")}
        </button>
      </div>
    );
  }
  const count = warp?.mesh.net?.points.length ?? 0;
  if (count < 2) {
    return (
      <span className="prop-label">
        {t("Click along the parts of {layer} that should bend", { layer: layer.name })}
      </span>
    );
  }
  return (
    <div className="tool-options prop-row">
      <span className="prop-label">{t("{n} points", { n: count })}</span>
      <button
        type="button"
        title={t("Switch to Warp Mesh (G) and drag the points to bend the picture")}
        onClick={() => editor.setTool("warp-mesh")}
      >
        {t("Bend the picture")}
      </button>
    </div>
  );
}
