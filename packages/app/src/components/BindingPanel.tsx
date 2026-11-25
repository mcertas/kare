import {
  autoBindPoints,
  bindLayer,
  canFlexiBind,
  clearPointWeights,
  flexiBindLayer,
  unboundRigLayers,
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
  // Resmin ızgarasına boyanmış ağırlıklar (v2.14).
  const imagePainted = Object.keys(pointWeights).filter((id) => id.startsWith(`${layer.id}#`));
  const selected = pointIds.filter((id) => selection.has(id));
  const influencing = new Set(flexi ?? rig.bones.map((b) => b.id));
  const paintBone = rig.bones.some((b) => b.id === selectedBoneId) ? selectedBoneId : null;
  // Hiç bağlı değilse (v2.16) kemikler oynayınca yerinde kalır: bağlamayı öner.
  const unbound = unboundRigLayers(rig).some((l) => l.id === layer.id);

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
          {unbound && (
            <div className="hint warn bind-suggest">
              <p>
                {layer.name} is not bound to the bones yet, so it stays put when they move. Bind it:
              </p>
              <div className="hint-layers">
                <button
                  type="button"
                  title="Each point follows the nearby bones, so the drawing bends with the skeleton"
                  onClick={() => store.execute(flexiBindLayer(doc, layer.id, null))}
                >
                  Bend with bones
                </button>
                {layer.type === "vector" && (
                  <button
                    type="button"
                    title="Bind every point to the nearest bone (in the rest pose)"
                    onClick={() => store.execute(autoBindPoints(doc, layer.id))}
                  >
                    Points to nearest bones
                  </button>
                )}
              </div>
            </div>
          )}
          <label className="prop-row">
            <span className="prop-label">Layer</span>
            <select
              className="prop-wide"
              value={layerBone}
              title="Bound to one bone: the whole layer moves with it. Flexible: each point follows the nearby bones, so the shape bends."
              onChange={(e) => setLayerBinding(e.target.value)}
            >
              <option value="">Not bound</option>
              {canFlexiBind(layer) && <option value={FLEXIBLE}>Flexible (bends)</option>}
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
          {isFlexi && layer.type !== "vector" && (
            <>
              {/* Resimde ağırlık boyama (v2.14): ızgara noktalarının kimlikleri "<katman>#<k>". */}
              <label className="prop-row">
                <span className="prop-label">Weights</span>
                <select
                  className="prop-wide"
                  value={paintBone ?? ""}
                  title="The bone whose weights the Paint Weights tool (W) shows and paints on this image's grid"
                  onChange={(e) => editor.setSelectedBone(e.target.value || null)}
                >
                  {paintBone === null && <option value="">Pick a bone to paint</option>}
                  {boneOptions}
                </select>
              </label>
              <button
                type="button"
                className="wide"
                disabled={imagePainted.length === 0}
                title="Remove the weights painted on this image; it goes back to automatic weights"
                onClick={() => store.execute(clearPointWeights(doc, layer.id, imagePainted))}
              >
                Reset painted weights
              </button>
            </>
          )}
          {layer.type === "vector" && (
            <>
              <p className="hint">
                To bind some points to a bone, select them with Lasso (3), pick the bone, and click
                Bind in the options bar above the canvas.
              </p>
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
