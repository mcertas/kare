import {
  findLayer,
  getChannel,
  layerKeyFrame,
  setLayerValues,
  type AnimatableLayerProperty,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { ActionsPanel } from "./ActionsPanel";
import { CompsPanel } from "./CompsPanel";
import { FloatingPanel, type PanelPosition } from "./FloatingPanel";
import { LayerDepthFields } from "./LayerDepthFields";
import { LayerEffectsFields } from "./LayerEffectsFields";
import { LayerPathFields } from "./LayerPathFields";
import { LayerTimeFields } from "./LayerTimeFields";
import { PosesPanel } from "./PosesPanel";
import { PalettePanel } from "./PalettePanel";
import { BrushesPanel } from "./BrushesPanel";
import { msg, t } from "../i18n";

/** Menüden açılan paneller (v2.2): Layer menüsünde katman ayarları, Animation'da aksiyonlar. */
export type FloatingPanelId =
  "path" | "time" | "depth" | "effects" | "comps" | "actions" | "poses" | "palette" | "brushes";

export const FLOATING_PANEL_TITLES: Readonly<Record<FloatingPanelId, string>> = {
  path: msg("Follow Path"),
  time: msg("Layer Time"),
  depth: msg("Depth (Parallax)"),
  effects: msg("Blend & Effects"),
  comps: msg("Layer Comps"),
  actions: msg("Actions"),
  poses: msg("Poses"),
  palette: msg("Color Palette"),
  brushes: msg("Brushes"),
};

/** Varsayılandan geniş paneller (styles.css .floating-panel-<id>). */
const PANEL_WIDTHS: Partial<Record<FloatingPanelId, number>> = { brushes: 400, palette: 360 };

interface LayerPanelsProps {
  /** Açık paneller; sonuncusu en üstte. */
  open: readonly FloatingPanelId[];
  positions: Readonly<Partial<Record<FloatingPanelId, PanelPosition>>>;
  onMove: (id: FloatingPanelId, position: PanelPosition) => void;
  onFocus: (id: FloatingPanelId) => void;
  onClose: (id: FloatingPanelId) => void;
  /** Düzenlenen doküman ve depo (aksiyon ya da sembol düzenlenirken onun görünümü). */
  doc: KareDocument;
  store: DocumentStore;
  /** Asıl doküman ve depo: katman düzenleri ve aksiyonlar ana dokümana aittir. */
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

/** Yüzen panelin genişliği (styles.css .floating-panel). */
const FLOATING_PANEL_WIDTH = 300;
/** Varsayılan üst kenar: seçenek çubuğunun ve tuvalin üstündeki uyarı şeridinin altında. */
const PANEL_TOP = 150;

/**
 * Varsayılan konum: tuvalin sağ kenarına yaslı, seçenek çubuğunun altında; açılan her panel biraz
 * kaymış. Tuvalin ortasındaki çizimi ve üstteki uyarı şeridini örtmesin diye (v2.16) sağ paneli
 * hesaba katar.
 */
function defaultPosition(index: number, width = FLOATING_PANEL_WIDTH): PanelPosition {
  if (typeof window === "undefined") return { x: 600, y: PANEL_TOP };
  const app = document.querySelector(".app");
  const panel = app ? parseFloat(getComputedStyle(app).getPropertyValue("--panel-width")) : 0;
  const right = window.innerWidth - (Number.isFinite(panel) ? panel : 0);
  const x = Math.max(100, right - width - 12 - index * 24);
  return { x, y: PANEL_TOP + index * 24 };
}

/** Menüden açılan yüzen paneller; her biri etkin katmanı (ya da dokümanı) izler. */
export function LayerPanels(props: LayerPanelsProps) {
  const { open, positions, onMove, onFocus, onClose } = props;
  return (
    <>
      {open.map((id, index) => (
        <FloatingPanel
          key={id}
          id={id}
          title={t(FLOATING_PANEL_TITLES[id])}
          position={positions[id] ?? defaultPosition(index, PANEL_WIDTHS[id])}
          z={index}
          onMove={(p) => onMove(id, p)}
          onFocus={() => onFocus(id)}
          onClose={() => onClose(id)}
        >
          <PanelContent id={id} {...props} />
        </FloatingPanel>
      ))}
    </>
  );
}

function PanelContent({
  id,
  doc,
  store,
  mainDoc,
  mainStore,
  editor,
  editorState,
}: LayerPanelsProps & { id: FloatingPanelId }) {
  const { activeLayerId, actionId, symbolId } = editorState;
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  // Katman zamanı kaydırılmışsa anahtarlar etkin katmanın kendi karesine yazılır.
  const frame =
    actionId === null ? layerKeyFrame(doc, activeLayerId, editorState.frame) : editorState.frame;
  const hint = (text: string) => <p className="hint">{text}</p>;

  switch (id) {
    case "comps":
      return actionId === null ? (
        <CompsPanel doc={mainDoc} store={mainStore} />
      ) : (
        hint(t("Layer comps belong to the main animation. Click Done in Actions first."))
      );
    case "actions":
      return symbolId === null ? (
        <ActionsPanel doc={mainDoc} store={mainStore} editor={editor} editorState={editorState} />
      ) : (
        hint(t("Actions belong to the main document. Click Done to leave the symbol first."))
      );
    case "palette":
      // Palet ana dokümana aittir (aksiyon ya da sembol düzenlenirken de).
      return (
        <PalettePanel
          doc={mainDoc}
          store={mainStore}
          editDoc={doc}
          editor={editor}
          editorState={editorState}
        />
      );
    case "brushes":
      // Fırçalar ana dokümana aittir; seçili şekiller düzenlenen dokümanda.
      return (
        <BrushesPanel
          doc={mainDoc}
          store={mainStore}
          editDoc={doc}
          editor={editor}
          editorState={editorState}
        />
      );
    case "poses": {
      if (layer?.type !== "bone")
        return hint(t("Select a bone layer to save and apply its poses."));
      const resolved = editor.getScene().layers.find((l) => l.id === layer.id);
      return (
        <PosesPanel
          key={layer.id}
          doc={doc}
          store={store}
          layer={layer}
          resolved={resolved?.kind === "bone" ? resolved : undefined}
          frame={frame}
          interpolation={editorState.interpolation}
        />
      );
    }
    default:
      break;
  }

  if (!layer) return hint(t("Select a layer."));
  const title = <p className="floating-panel-layer">{layer.name}</p>;
  switch (id) {
    case "path": {
      const keyMark = (property: AnimatableLayerProperty) => {
        const channel = getChannel(doc.animation, { kind: "layer", layerId: layer.id, property });
        if (!channel) return "";
        return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
      };
      return (
        <>
          {title}
          <LayerPathFields
            key={`path-${layer.id}`}
            doc={doc}
            store={store}
            layer={layer}
            frame={frame}
            keyMark={keyMark("path")}
            onProgress={(path, tx) =>
              store.execute(
                setLayerValues(
                  store.getState().doc,
                  layer.id,
                  { path },
                  frame,
                  "Transform layer",
                  editorState.interpolation,
                ),
                tx,
              )
            }
          />
        </>
      );
    }
    case "time":
      return (
        <>
          {title}
          <LayerTimeFields key={`time-${layer.id}`} store={store} layer={layer} />
        </>
      );
    case "depth":
      return (
        <>
          {title}
          <LayerDepthFields key={`depth-${layer.id}`} store={store} layer={layer} />
        </>
      );
    case "effects":
      return (
        <>
          {title}
          <LayerEffectsFields
            key={layer.id}
            store={store}
            layer={layer}
            frame={frame}
            interpolation={editorState.interpolation}
            resolved={editor.getScene().layers.find((l) => l.id === layer.id)?.effects}
          />
        </>
      );
  }
}
