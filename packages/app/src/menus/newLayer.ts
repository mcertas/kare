import {
  createBoneLayer,
  createId,
  createNoteLayer,
  createParticleLayer,
  createRasterLayer,
  createSwitchLayer,
  createVectorLayer,
  DEFAULT_NOTE,
  nextLayerName,
  noteBoxSize,
  startWarpNet,
  wrapInWarpLayer,
  type DocumentStore,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { t } from "../i18n";
import type { LayerOps } from "../layerOps";
import type { MenuCommand } from "./menu";

/** Eklenebilen bir katman türü: katman panelinin "+" menüsü ve sağ tık menüleri kullanır. */
export interface NewLayerItem {
  readonly label: string;
  readonly icon: string;
  readonly hint: string;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
}

/** Az kullanılan katman türleri (vektör katmanı ve grup panelde ayrı düğmedir). */
export function moreLayerItems(
  store: DocumentStore,
  editor: Editor,
  ops: LayerOps,
): NewLayerItem[] {
  const doc = () => store.getState().doc;
  const name = (prefix: string) => nextLayerName(doc().layers, prefix);
  const active = editor.getState().activeLayerId;
  return [
    {
      label: t("Bone layer"),
      icon: "layer-bone",
      hint: t("Skeleton: draw bones with Add Bone (N), then drag layers into it"),
      onSelect: () => ops.insert(ops.centered(createBoneLayer(name("Skeleton")))),
    },
    {
      label: t("Switch layer"),
      icon: "layer-switch",
      hint: t("Shows one of its layers at a time: mouth shapes, poses, frame-by-frame drawings"),
      onSelect: () => ops.insert(ops.centered(createSwitchLayer(name("Switch")))),
    },
    {
      label: t("Warp"),
      icon: "layer-warp",
      hint:
        active === null
          ? t("Select a layer first: Warp bends the active layer with lines you draw over it")
          : t(
              "Draw lines over the active layer, then drag their points on later frames to bend it",
            ),
      disabled: active === null,
      onSelect: () => {
        if (active === null) return;
        const { command, layerId } = wrapInWarpLayer(doc(), active, name("Warp"));
        // Ağı kullanıcı resmin biçimine göre çizer (Moho'daki gibi); düzenli ızgara panelden.
        const transaction = createId("tx");
        store.execute(command, transaction);
        store.execute(startWarpNet(doc(), layerId), transaction);
        editor.setActiveLayer(layerId);
        if (editor.getState().actionId === null) editor.setFrame(0);
        editor.setTool("warp-mesh");
      },
    },
    {
      label: t("Raster layer"),
      icon: "layer-raster",
      hint: t(
        "Paint pixels with Paint Brush (5) and Raster Eraser (6); one drawing per frame for frame-by-frame animation",
      ),
      onSelect: () => {
        ops.insert(createRasterLayer(name("Raster"), doc().meta));
        editor.setTool("paint-brush");
      },
    },
    {
      label: t("Particles"),
      icon: "layer-particles",
      hint: t(
        "Rain, snow, dust, sparks, fire or smoke; choose and adjust them in the layer settings",
      ),
      onSelect: () => ops.insert(createParticleLayer(name("Particles"), "snow", doc().meta)),
    },
    {
      label: t("Guide layer"),
      icon: "layer-guide",
      hint: t("For sketches and reference drawings: shows faded while editing, never in exports"),
      onSelect: () =>
        ops.insert(ops.centered({ ...createVectorLayer(name("Guide")), guide: true })),
    },
    {
      label: t("Note"),
      icon: "layer-note",
      hint: t(
        "A sticky note for yourself or your team; shows only while editing, never in exports",
      ),
      onSelect: () => {
        // Not sayfanın ortasında açılır.
        const size = noteBoxSize({ ...DEFAULT_NOTE, content: "Note", x: 0, y: 0 });
        const { meta } = doc();
        ops.insert(
          createNoteLayer(name("Note"), "Note", {
            x: (meta.width - size.width) / 2,
            y: (meta.height - size.height) / 2,
          }),
        );
      },
    },
    {
      label: t("Image…"),
      icon: "layer-image",
      hint: t("Import a PNG or JPG"),
      onSelect: () => void ops.importImage(),
    },
  ];
}

/** Bütün yeni katman türleri, sağ tık menüsü satırları olarak. */
export function newLayerCommands(
  store: DocumentStore,
  editor: Editor,
  ops: LayerOps,
): MenuCommand[] {
  return [
    { label: t("Vector layer"), onSelect: ops.newVectorLayer },
    { label: t("Group"), onSelect: ops.newGroup },
    ...moreLayerItems(store, editor, ops).map(({ label, hint, disabled, onSelect }) => ({
      label,
      title: hint,
      onSelect,
      ...(disabled ? { disabled } : {}),
    })),
  ];
}
