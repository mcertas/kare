import {
  MAX_WARP_CELLS,
  fitWarpMesh,
  resetWarpPoints,
  resizeWarpMesh,
  type DocumentStore,
  type Id,
  type KareDocument,
  type WarpLayer,
} from "@kare/core";
import { askConfirm } from "./ConfirmDialog";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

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
}: WarpPanelProps) {
  const { cols, rows, points } = layer.mesh;
  const keyed = points.some(
    (p) => mainDoc.animation.points[p.id] || mainDoc.actions.some((a) => a.animation.points[p.id]),
  );
  const rebuild = async (run: () => void) => {
    if (
      keyed &&
      !(await askConfirm(
        "This removes the mesh's keys (also in actions). The current bend is kept.",
        { confirm: "Remove keys" },
      ))
    ) {
      return;
    }
    run();
  };
  const selected = points.filter((p) => selection.has(p.id));

  return (
    <PanelSection id="warp" title={`Warp · ${layer.name}`}>
      <p className="hint">
        Drag mesh points with Warp Mesh (G) to bend everything in this layer. ] turns on soft
        selection, [ turns it down. To bend with a dial, edit an action and move the mesh there.
      </p>
      <div className="prop-row">
        <span className="prop-label">Mesh</span>
        <NumberField
          className="axis-field"
          label="Columns"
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
          label="Rows"
          live={false}
          value={rows}
          min={1}
          max={MAX_WARP_CELLS}
          onCommit={(next) =>
            void rebuild(() => mainStore.execute(resizeWarpMesh(mainDoc, layer.id, cols, next)))
          }
        />
      </div>
      <div className="layer-actions">
        <button
          type="button"
          title="Fit the mesh around this layer's drawings"
          onClick={() => void rebuild(() => mainStore.execute(fitWarpMesh(mainDoc, layer.id)))}
        >
          Fit to content
        </button>
        <button
          type="button"
          title={
            selected.length > 0
              ? "Move the selected mesh points back to their rest place on this frame"
              : "Move all mesh points back to their rest place on this frame"
          }
          onClick={() => {
            const doc = store.getState().doc;
            const ids = selected.length > 0 ? new Set(selected.map((p) => p.id)) : undefined;
            store.execute(resetWarpPoints(doc, layer.id, frame, interpolation, ids));
          }}
        >
          {selected.length > 0 ? "Reset selected" : "Reset mesh"}
        </button>
      </div>
    </PanelSection>
  );
}
