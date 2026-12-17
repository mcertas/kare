import {
  MAX_WARP_CELLS,
  fitWarpMesh,
  resetWarpPoints,
  removeWarpNet,
  resizeWarpMesh,
  startWarpNet,
  warpPoints,
  type DocumentStore,
  type Id,
  type KareDocument,
  type WarpLayer,
} from "@kare/core";
import { askConfirm } from "./ConfirmDialog";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

import { t } from "../i18n";
interface WarpPanelProps {
  /** Düzenlenen doküman ve depo (aksiyon düzenlenirken aksiyon görünümü). */
  store: DocumentStore;
  /** Asıl depo: ızgarayı yeniden kurmak aksiyonlardaki anahtarları da siler. */
  mainDoc: KareDocument;
  mainStore: DocumentStore;
  layer: WarpLayer;
  selection: ReadonlySet<Id>;
  frame: number;
  interpolation: string;
  /** Warp aracını seçer (ağ türü değişince). */
  onWarpTool: () => void;
}

/** Ağı kaldıran işlemden önce, ağın anahtarları varsa sorar; iş yapılacaksa `true`. */
export async function confirmMeshChange(doc: KareDocument, layer: WarpLayer): Promise<boolean> {
  const keyed = warpPoints(layer.mesh).some(
    (p) => doc.animation.points[p.id] || doc.actions.some((a) => a.animation.points[p.id]),
  );
  if (!keyed) return true;
  return askConfirm(
    layer.mesh.net
      ? t("This removes the drawn mesh and its keys (also in actions).")
      : t("This removes the mesh's keys (also in actions). The current bend is kept."),
    { confirm: t("Remove keys") },
  );
}

/** Warp katmanının ızgara ayarları: hücre sayısı, içeriğe oturtma, noktaları sıfırlama. */
export function WarpPanel({
  store,
  mainDoc,
  mainStore,
  layer,
  selection,
  frame,
  interpolation,
  onWarpTool,
}: WarpPanelProps) {
  const { cols, rows, net } = layer.mesh;
  const points = warpPoints(layer.mesh);
  const rebuild = async (run: () => void) => {
    if (await confirmMeshChange(mainDoc, layer)) run();
  };
  const selected = points.filter((p) => selection.has(p.id));

  return (
    <PanelSection id="warp" title={t("Warp · {name}", { name: layer.name })}>
      <p className="hint">
        {net
          ? t(
              "Draw the mesh with Warp (G) on frame 0. On later frames, drag its points to bend everything in this layer. To bend with a dial, edit an action and move the points there.",
            )
          : t(
              "Drag mesh points with Warp (G) to bend everything in this layer. ] turns on soft selection, [ turns it down. To bend with a dial, edit an action and move the mesh there.",
            )}
      </p>
      <div className="layer-actions">
        <button
          type="button"
          title={
            net
              ? t("Remove the drawn mesh and bend with an even grid again")
              : t("Replace the grid with a mesh you draw over the picture")
          }
          onClick={() =>
            void rebuild(() => {
              mainStore.execute(
                net ? removeWarpNet(mainDoc, layer.id) : startWarpNet(mainDoc, layer.id),
              );
              onWarpTool();
            })
          }
        >
          {net ? t("Use a grid") : t("Draw a mesh instead")}
        </button>
      </div>
      {!net && (
        <div className="prop-row">
          <span className="prop-label">{t("Mesh")}</span>
          <NumberField
            className="axis-field"
            label={t("Columns")}
            live={false}
            value={cols}
            min={1}
            max={MAX_WARP_CELLS}
            onCommit={(next) =>
              void rebuild(() => mainStore.execute(resizeWarpMesh(mainDoc, layer.id, next, rows)))
            }
          />
          <NumberField
            className="axis-field"
            label={t("Rows")}
            live={false}
            value={rows}
            min={1}
            max={MAX_WARP_CELLS}
            onCommit={(next) =>
              void rebuild(() => mainStore.execute(resizeWarpMesh(mainDoc, layer.id, cols, next)))
            }
          />
        </div>
      )}
      <div className="layer-actions">
        {!net && (
          <button
            type="button"
            title={t("Fit the mesh around this layer's drawings")}
            onClick={() => void rebuild(() => mainStore.execute(fitWarpMesh(mainDoc, layer.id)))}
          >
            {t("Fit to content")}
          </button>
        )}
        <button
          type="button"
          title={
            selected.length > 0
              ? t("Move the selected mesh points back to their rest place on this frame")
              : t("Move all mesh points back to their rest place on this frame")
          }
          onClick={() => {
            const doc = store.getState().doc;
            const ids = selected.length > 0 ? new Set(selected.map((p) => p.id)) : undefined;
            store.execute(resetWarpPoints(doc, layer.id, frame, interpolation, ids));
          }}
        >
          {selected.length > 0 ? t("Reset selected") : t("Reset mesh")}
        </button>
      </div>
    </PanelSection>
  );
}
