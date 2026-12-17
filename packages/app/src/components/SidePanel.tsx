import {
  findLayer,
  isSkinnable,
  locateLayer,
  switchesInside,
  layerKeyFrame,
  parentSwitch,
  rigOf,
  type DocumentStore,
  type KareDocument,
  type OrderDirection,
  type ShapeStyle,
} from "@kare/core";
import type { FillRule } from "@kare/geometry";
import { selectedShapes, type Editor, type EditorState } from "@kare/tools";

import { BindingPanel } from "./BindingPanel";
import { BonePanel } from "./BonePanel";
import { DialsPanel } from "./DialsPanel";
import { CameraPanel } from "./CameraPanel";
import { LayerPanel } from "./LayerPanel";
import type { FloatingPanelId } from "./LayerPanels";
import { LayerProperties } from "./LayerProperties";
import { useMenu } from "./MenuHost";
import { layerListMenu } from "../menus/layerMenu";
import { PanelSection } from "./PanelSection";
import { ShapeTweenPanel } from "./ShapeTweenPanel";
import { RasterPanel } from "./RasterPanel";
import { ParticlePanel } from "./ParticlePanel";
import { SymbolsPanel } from "./SymbolsPanel";
import { NotePanel } from "./NotePanel";
import { TextPanel } from "./TextPanel";
import { SwitchPanel } from "./SwitchPanel";
import { SkinsPanel } from "./SkinsPanel";
import { WarpPanel } from "./WarpPanel";
import { NumberField } from "./NumberField";

import { msg, t } from "../i18n";
const ORDER_BUTTONS: { direction: OrderDirection; label: string }[] = [
  { direction: "front", label: msg("To front") },
  { direction: "forward", label: msg("Forward") },
  { direction: "backward", label: msg("Backward") },
  { direction: "back", label: msg("To back") },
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
  /** Layer menüsündeki yüzen paneli açar (katman satırındaki "fx" işareti). */
  onOpenPanel?: (id: FloatingPanelId) => void;
}

export function SidePanel({
  onOpenPanel,
  doc,
  store,
  mainDoc,
  mainStore,
  editor,
  editorState,
  onAddDrawing,
}: SidePanelProps) {
  const menu = useMenu();
  const tool = editor.activeTool();
  const { activeLayerId } = editorState;
  // Katman zamanı kaydırılmışsa anahtarlar etkin katmanın kendi karesine yazılır.
  const keyFrame =
    editorState.actionId === null
      ? layerKeyFrame(doc, activeLayerId, editorState.frame)
      : editorState.frame;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  const shapes = layer?.type === "vector" ? selectedShapes(layer, editorState.selection) : [];
  // Renkler (Fill, Stroke, Width, Brush) v2.5'ten beri seçenek çubuğunda (StyleFields).
  const only = shapes.length === 1 ? shapes[0] : undefined;
  const shown = only && editor.getScene().layers.find((l) => l.id === activeLayerId);
  const animated =
    shown?.kind === "vector" ? shown.shapes.find((s) => s.id === only?.id)?.style : undefined;
  const fillRule = shapes[0]?.style.fillRule;
  const wobble = shapes[0]?.style.wobble;
  // Çizgi açılması bu karedeki (canlanmış) haliyle.
  const exposure: Partial<ShapeStyle> = animated ?? shapes[0]?.style ?? {};

  const setStyle = (patch: Partial<ShapeStyle>, transaction?: string) =>
    editor.perform({ type: "style", patch, transaction });

  return (
    <aside
      className="side-panel"
      onContextMenu={(e) => {
        // Panelin boş yeri: yeni katman menüsü (liste içeriği kadar uzundur, boş yeri yoktur).
        if (e.target === e.currentTarget) menu.open(e, t("Layers"), layerListMenu);
      }}
    >
      {layer?.type === "raster" && (
        <RasterPanel doc={doc} store={store} layer={layer} frame={keyFrame} />
      )}
      {layer?.type === "particles" && (
        <ParticlePanel
          doc={doc}
          store={store}
          layer={layer}
          frame={keyFrame}
          interpolation={editorState.interpolation}
        />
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
      <LayerPanel
        doc={doc}
        store={store}
        editor={editor}
        activeLayerId={activeLayerId}
        frame={editorState.actionId === null ? editorState.frame : null}
        onOpenPanel={onOpenPanel}
      />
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
      {(() => {
        // Kostümler (v2.12): etkin kemik/grup katmanınınki ya da içinde olunan karakterinki.
        if (!layer) return null;
        const holder = isSkinnable(layer)
          ? layer
          : [...(locateLayer(doc.layers, layer.id)?.ancestors ?? [])]
              .reverse()
              .find((a) => isSkinnable(a) && (a.skins?.length ?? 0) > 0);
        // Kostüm yoksa bölüm yalnızca içinde switch olan karakterde görünür (panel kalabalıklaşmasın).
        const useful =
          holder &&
          isSkinnable(holder) &&
          ((holder.skins?.length ?? 0) > 0 || switchesInside(holder).length > 0);
        return useful && holder && isSkinnable(holder) ? (
          <SkinsPanel doc={doc} store={store} layer={holder} frame={keyFrame} />
        ) : null;
      })()}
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
          onWarpTool={() => editor.setTool("warp-mesh")}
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
        <PanelSection id="shape" title={t("Shape")}>
          <div className="button-grid">
            {ORDER_BUTTONS.map(({ direction, label }) => (
              <button
                key={direction}
                type="button"
                onClick={() => editor.perform({ type: "order", direction })}
              >
                {t(label)}
              </button>
            ))}
          </div>
          <label className="field">
            <span>{t("Fill rule")}</span>
            <select
              value={fillRule}
              onChange={(e) => setStyle({ fillRule: e.target.value as FillRule })}
            >
              <option value="evenodd">{t("Even-odd (nested = hole)")}</option>
              <option value="nonzero">{t("Nonzero (direction-based)")}</option>
            </select>
          </label>
          <button
            type="button"
            className="wide"
            disabled={shapes.length < 2}
            title={t("Combines the selected shapes into one; nested ones become holes")}
            onClick={() => editor.perform({ type: "combine" })}
          >
            {t("Combine (cut holes)")}
          </button>
          <button
            type="button"
            className="wide"
            disabled={!shapes.some((s) => s.contours.length > 1)}
            title={t("Makes the parts that don't touch into shapes of their own")}
            onClick={() => editor.perform({ type: "separate" })}
          >
            {t("Separate pieces")}
          </button>
          <div
            className="prop-row"
            title={t(
              "Wobble makes the points jitter a little, like a hand-drawn line that boils. Every N frames sets how often it changes; 0 turns it off.",
            )}
          >
            <span className="prop-label">{t("Wobble")}</span>
            <NumberField
              className="axis-field"
              label={t("Amount")}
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
              label={t("Every")}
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
            title={t(
              "Line exposure draws only part of the line, from Start to End along its length: animate End from 0% to 100% to draw the line on. The fill is not affected.",
            )}
          >
            <span className="prop-label">{t("Exposure")}</span>
            <NumberField
              className="axis-field"
              label={t("Start %")}
              value={Math.round((exposure.strokeStart ?? 0) * 1000) / 10}
              min={0}
              max={100}
              onCommit={(value, tx) => setStyle({ strokeStart: value / 100 }, tx)}
            />
            <NumberField
              className="axis-field"
              label={t("End %")}
              value={Math.round((exposure.strokeEnd ?? 1) * 1000) / 10}
              min={0}
              max={100}
              onCommit={(value, tx) => setStyle({ strokeEnd: value / 100 }, tx)}
            />
          </div>
        </PanelSection>
      )}

      {/* Smooth/Sharpen yalnızca vektör noktalarında; warp ızgara noktalarının tutamağı yok (v2.16). */}
      {editorState.selection.size > 0 && layer?.type === "vector" && (
        <PanelSection
          id="points"
          title={t("Points · {n} selected", { n: editorState.selection.size })}
        >
          <div className="button-grid">
            <button
              type="button"
              title={t("Compute handles automatically from neighboring points")}
              onClick={() => editor.perform({ type: "smooth" })}
            >
              {t("Smooth")}
            </button>
            <button
              type="button"
              title={t("Remove handles and make a sharp corner")}
              onClick={() => editor.perform({ type: "sharpen" })}
            >
              {t("Sharpen")}
            </button>
          </div>
        </PanelSection>
      )}
    </aside>
  );
}

/** Kabın içindeki vektör katmanları, katman listesindeki sırayla (üstteki önce). */
