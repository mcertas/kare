import {
  autoBindPoints,
  bindLayer,
  bindPoints,
  type BoneLayer,
  type DocumentStore,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { allPointIds } from "@kare/tools";
import { PanelSection } from "./PanelSection";

interface BindingPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Katmanın içinde bulunduğu kemik katmanı. */
  rig: BoneLayer;
  selection: ReadonlySet<Id>;
}

/** Seçim listesinde "karışık" (seçili noktalar farklı kemiklere bağlı) değeri. */
const MIXED = "\u0000mixed";

/**
 * İskeletin altındaki katmanı kemiklere bağlama: katmanı bütün olarak bir kemiğe, ya da
 * noktalarını (seçili olanları veya hepsini en yakın kemiğe) tek tek.
 */
export function BindingPanel({ doc, store, layer, rig, selection }: BindingPanelProps) {
  const layerBone = rig.layerBindings?.[layer.id] ?? "";
  const pointBindings = rig.pointBindings ?? {};
  const pointIds = layer.type === "vector" ? allPointIds(layer) : [];
  const boundCount = pointIds.filter((id) => pointBindings[id] !== undefined).length;
  const selected = pointIds.filter((id) => selection.has(id));
  const selectedBones = new Set(selected.map((id) => pointBindings[id] ?? ""));
  const selectedValue =
    selectedBones.size === 1 ? ([...selectedBones][0] ?? "") : selected.length > 0 ? MIXED : "";

  const boneOptions = rig.bones.map((bone) => (
    <option key={bone.id} value={bone.id}>
      {bone.name}
    </option>
  ));

  return (
    <PanelSection id="binding" title={`Bones · ${rig.name}`}>
      {rig.bones.length === 0 ? (
        <p className="hint">
          {rig.name} has no bones yet. Select it and draw bones with the Add Bone tool (N).
        </p>
      ) : (
        <>
          <label className="prop-row">
            <span className="prop-label">Layer</span>
            <select
              className="prop-wide"
              value={layerBone}
              title="The whole layer moves with this bone"
              onChange={(e) =>
                store.execute(
                  bindLayer(doc, layer.id, e.target.value === "" ? null : e.target.value),
                )
              }
            >
              <option value="">Not bound</option>
              {boneOptions}
            </select>
          </label>
          {layer.type === "vector" && (
            <>
              <label className="prop-row">
                <span className="prop-label">Points</span>
                <select
                  className="prop-wide"
                  value={selectedValue}
                  disabled={selected.length === 0}
                  title="Bind the selected points to a bone; each point then moves with its bone"
                  onChange={(e) =>
                    store.execute(
                      bindPoints(
                        doc,
                        layer.id,
                        selected,
                        e.target.value === "" ? null : e.target.value,
                      ),
                    )
                  }
                >
                  {selected.length === 0 && <option value="">Select points first</option>}
                  {selectedValue === MIXED && <option value={MIXED}>Mixed</option>}
                  {selected.length > 0 && <option value="">Not bound</option>}
                  {boneOptions}
                </select>
              </label>
              <p className="hint binding-count">
                {boundCount} of {pointIds.length} points bound
                {layerBone && boundCount > 0 && " — the layer is bound too, so they move twice"}
              </p>
              <button
                type="button"
                className="wide"
                disabled={pointIds.length === 0}
                title="Bind every point to the nearest bone (in the rest pose)"
                onClick={() => store.execute(autoBindPoints(doc, layer.id))}
              >
                Bind all points to nearest bones
              </button>
            </>
          )}
        </>
      )}
    </PanelSection>
  );
}
