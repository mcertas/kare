import {
  autoBindPoints,
  bindLayer,
  bindPoints,
  clearPointWeights,
  flexiBindLayer,
  type BoneLayer,
  type DocumentStore,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { allPointIds, type Editor } from "@kare/tools";
import { PanelSection } from "./PanelSection";

interface BindingPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  layer: Layer;
  /** Katmanın içinde bulunduğu kemik katmanı. */
  rig: BoneLayer;
  selection: ReadonlySet<Id>;
  selectedBoneId: Id | null;
}

/** Seçim listesinde "karışık" (seçili noktalar farklı kemiklere bağlı) değeri. */
const MIXED = "\u0000mixed";
/** Katman listesinde esnek bağlama seçeneği. */
const FLEXIBLE = "\u0000flexible";

/**
 * İskeletin altındaki katmanı kemiklere bağlama: katmanı bütün olarak bir kemiğe (katı) ya
 * da esnek olarak birden çok kemiğe; noktaları tek tek bir kemiğe; ağırlıkları boyamak için
 * kemik seçimi ve boyanmış ağırlıkları sıfırlama.
 */
export function BindingPanel({
  doc,
  store,
  editor,
  layer,
  rig,
  selection,
  selectedBoneId,
}: BindingPanelProps) {
  const flexi = rig.flexiBindings?.[layer.id];
  const isFlexi = flexi !== undefined;
  const layerBone = isFlexi ? FLEXIBLE : (rig.layerBindings?.[layer.id] ?? "");
  const pointBindings = rig.pointBindings ?? {};
  const pointWeights = rig.pointWeights ?? {};
  const pointIds = layer.type === "vector" ? allPointIds(layer) : [];
  const boundCount = pointIds.filter((id) => pointBindings[id] !== undefined).length;
  const paintedCount = pointIds.filter((id) => pointWeights[id] !== undefined).length;
  const selected = pointIds.filter((id) => selection.has(id));
  const selectedBones = new Set(selected.map((id) => pointBindings[id] ?? ""));
  const selectedValue =
    selectedBones.size === 1 ? ([...selectedBones][0] ?? "") : selected.length > 0 ? MIXED : "";
  const influencing = new Set(flexi ?? rig.bones.map((b) => b.id));
  const paintBone = rig.bones.some((b) => b.id === selectedBoneId) ? selectedBoneId : null;

  const boneOptions = rig.bones.map((bone) => (
    <option key={bone.id} value={bone.id}>
      {bone.name}
    </option>
  ));

  const setLayerBinding = (value: string) => {
    if (value === FLEXIBLE) store.execute(flexiBindLayer(doc, layer.id, null));
    else if (value === "" && isFlexi) store.execute(flexiBindLayer(doc, layer.id, undefined));
    else store.execute(bindLayer(doc, layer.id, value === "" ? null : value));
  };

  /** Esnek bağda bir kemiği aç/kapa; hepsi seçiliyse `null` (yeni kemikler de etkiler). */
  const toggleInfluence = (boneId: Id) => {
    const next = new Set(influencing);
    if (next.has(boneId)) next.delete(boneId);
    else next.add(boneId);
    if (next.size === 0) return;
    const all = rig.bones.every((b) => next.has(b.id));
    const ids = all ? null : rig.bones.map((b) => b.id).filter((id) => next.has(id));
    store.execute(flexiBindLayer(doc, layer.id, ids));
  };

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
              title="Bound to one bone: the whole layer moves with it. Flexible: each point follows the nearby bones, so the shape bends."
              onChange={(e) => setLayerBinding(e.target.value)}
            >
              <option value="">Not bound</option>
              {layer.type === "vector" && <option value={FLEXIBLE}>Flexible (bends)</option>}
              {boneOptions}
            </select>
          </label>
          {isFlexi && (
            <fieldset className="influence-list">
              <legend className="hint">Bones that bend this layer</legend>
              {rig.bones.map((bone) => (
                <label key={bone.id} className="check-row">
                  <input
                    type="checkbox"
                    checked={influencing.has(bone.id)}
                    disabled={influencing.has(bone.id) && influencing.size === 1}
                    onChange={() => toggleInfluence(bone.id)}
                  />
                  <span className="bone-color" style={{ background: bone.color }} />
                  {bone.name}
                </label>
              ))}
            </fieldset>
          )}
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
                {paintedCount > 0 && `, ${paintedCount} with painted weights`}
                {layerBone &&
                  !isFlexi &&
                  boundCount > 0 &&
                  " — the layer is bound too, so they move twice"}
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
              <label className="prop-row">
                <span className="prop-label">Weights</span>
                <select
                  className="prop-wide"
                  value={paintBone ?? ""}
                  title="The bone whose weights the Paint Weights tool (W) shows and paints"
                  onChange={(e) => editor.setSelectedBone(e.target.value || null)}
                >
                  {paintBone === null && <option value="">Pick a bone to paint</option>}
                  {boneOptions}
                </select>
              </label>
              <button
                type="button"
                className="wide"
                disabled={paintedCount === 0}
                title="Remove painted weights (of the selected points, or of all points if none are selected). Flexible layers go back to automatic weights."
                onClick={() =>
                  store.execute(
                    clearPointWeights(doc, layer.id, selected.length > 0 ? selected : pointIds),
                  )
                }
              >
                {selected.length > 0 ? "Reset weights of selected points" : "Reset painted weights"}
              </button>
            </>
          )}
        </>
      )}
    </PanelSection>
  );
}
