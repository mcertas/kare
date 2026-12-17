import {
  pointWidth,
  setPointWidths,
  startWarpNet,
  type KareDocument,
  type Layer,
  type Shape,
  type VectorLayer,
} from "@kare/core";
import { TOOL_SIZES, warpOf, type Editor, type EditorState, type ToolSizeId } from "@kare/tools";
import { useEffect } from "react";
import { t, translate } from "../i18n";
import { rememberShape, SHAPE_TOOLS } from "../shapeTools";
import { Icon } from "./Icon";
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

/** Warp: sıradaki adım (ağı çiz, sonraki karede bük). */
export function WarpFields({
  doc,
  layer,
  frame,
  editor,
  editorState,
}: {
  readonly doc: KareDocument;
  readonly layer: Layer | undefined;
  /** Katmanın kendi zamanındaki kare. */
  readonly frame: number;
  readonly editor: Editor;
  readonly editorState: EditorState;
}) {
  if (!layer) return <p className="hint warn">{t("Select the picture to bend.")}</p>;
  const warp = warpOf(doc, layer);
  if (warp && !warp.mesh.net) {
    if (frame !== 0 || editorState.actionId !== null) return null;
    return (
      <button
        type="button"
        title={t("Replace the grid with lines you draw along the shape of the picture")}
        onClick={() =>
          void confirmMeshChange(editor.document(), warp).then((yes) => {
            if (!yes) return;
            editor.setActiveLayer(warp.id);
            editor.execute(startWarpNet(editor.document(), warp.id));
          })
        }
      >
        {t("Draw lines instead of the grid")}
      </button>
    );
  }
  const count = warp?.mesh.net?.points.length ?? 0;
  if (frame !== 0) {
    if (count > 0) return null;
    return (
      <div className="hint warn">
        <p>
          {editorState.actionId === null
            ? t("Nothing to bend yet. Draw a mesh over the picture on frame 0, the setup frame.")
            : t("Finish editing the action and draw a mesh over the picture on frame 0 first.")}
        </p>
        {editorState.actionId === null && (
          <button type="button" onClick={() => editor.setFrame(0)}>
            {t("Go to frame 0")}
          </button>
        )}
      </div>
    );
  }
  return (
    <span className="prop-label">
      {count < 2
        ? t("Click along the parts of {layer} that should bend", {
            layer: (layer.type === "warp" ? layer.children[0]?.name : undefined) ?? layer.name,
          })
        : t("{n} points · go to a later frame and drag them to bend", { n: count })}
    </span>
  );
}

/** Çizilecek hazır şekil: dikdörtgen, elips, üçgen ya da çokgen. */
export function ShapePicker({
  editor,
  active,
}: {
  readonly editor: Editor;
  readonly active: string;
}) {
  // Araç çubuğundaki Shapes düğmesi bir dahaki sefere bunu açar (kısayolla seçilince de).
  useEffect(() => rememberShape(active), [active]);
  return (
    <div className="tool-options lasso-shapes" role="group" aria-label={t("Shape to draw")}>
      {SHAPE_TOOLS.map((id) => {
        const tool = editor.tools.get(id);
        if (!tool) return null;
        const label = translate(tool.label);
        return (
          <button
            key={id}
            type="button"
            className={`icon-button ${id === active ? "active" : ""}`}
            aria-label={label}
            aria-pressed={id === active}
            title={`${label}\n${translate(tool.hint)}`}
            onClick={() => editor.setTool(id)}
          >
            <Icon name={id} size={18} />
          </button>
        );
      })}
    </div>
  );
}
