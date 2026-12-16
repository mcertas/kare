import {
  autoBindPoints,
  bindLayer,
  canFlexiBind,
  clearPointWeights,
  flexiBindLayer,
  refineForBones,
  unboundRigLayers,
  type BoneLayer,
  type DocumentStore,
  type Id,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { allPointIds, type Editor } from "@kare/tools";
import { useMemo } from "react";
import { PanelSection } from "./PanelSection";

import { t } from "../i18n";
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
  const refine = useMemo(() => refineForBones(doc, layer.id), [doc, layer.id]);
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
    <PanelSection id="binding" title={t("Bones · {name}", { name: rig.name })}>
      {rig.bones.length === 0 ? (
        <p className="hint">
          {t("{name} has no bones yet. Select it and draw bones with the Add Bone tool (N).", {
            name: rig.name,
          })}
        </p>
      ) : (
        <>
          {unbound && (
            <div className="hint warn bind-suggest">
              <p>
                {t(
                  "{name} is not bound to the bones yet, so it stays put when they move. Bind it:",
                  {
                    name: layer.name,
                  },
                )}
              </p>
              <div className="hint-layers">
                <button
                  type="button"
                  title={t(
                    "Each point follows the nearby bones, so the drawing bends with the skeleton",
                  )}
                  onClick={() => store.execute(flexiBindLayer(doc, layer.id, null))}
                >
                  {t("Bend with bones")}
                </button>
                {layer.type === "vector" && (
                  <button
                    type="button"
                    title={t("Bind every point to the nearest bone (in the rest pose)")}
                    onClick={() => store.execute(autoBindPoints(doc, layer.id))}
                  >
                    {t("Points to nearest bones")}
                  </button>
                )}
              </div>
            </div>
          )}
          <label className="prop-row">
            <span className="prop-label">{t("Layer")}</span>
            <select
              className="prop-wide"
              value={layerBone}
              title={t(
                "Bound to one bone: the whole layer moves with it. Flexible: each point follows the nearby bones, so the shape bends.",
              )}
              onChange={(e) => setLayerBinding(e.target.value)}
            >
              <option value="">{t("Not bound")}</option>
              {canFlexiBind(layer) && <option value={FLEXIBLE}>{t("Flexible (bends)")}</option>}
              {boneOptions}
            </select>
          </label>
          {refine && (
            <div className="hint warn bind-suggest">
              <p>
                {t(
                  "This drawing has few points, so it can't bend at the joints. Adding points doesn't change how it looks.",
                )}
              </p>
              <div className="hint-layers">
                <button type="button" onClick={() => store.execute(refine)}>
                  {t("Add points")}
                </button>
              </div>
            </div>
          )}
          {isFlexi && (
            <fieldset className="influence-list">
              <legend className="hint">{t("Bones that bend this layer")}</legend>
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
                <span className="prop-label">{t("Weights")}</span>
                <select
                  className="prop-wide"
                  value={paintBone ?? ""}
                  title={t(
                    "The bone whose weights the Paint Weights tool (W) shows and paints on this image's grid",
                  )}
                  onChange={(e) => editor.setSelectedBone(e.target.value || null)}
                >
                  {paintBone === null && <option value="">{t("Pick a bone to paint")}</option>}
                  {boneOptions}
                </select>
              </label>
              <button
                type="button"
                className="wide"
                disabled={imagePainted.length === 0}
                title={t(
                  "Remove the weights painted on this image; it goes back to automatic weights",
                )}
                onClick={() => store.execute(clearPointWeights(doc, layer.id, imagePainted))}
              >
                {t("Reset painted weights")}
              </button>
            </>
          )}
          {layer.type === "vector" && (
            <>
              <p className="hint">
                {t(
                  "To bind some points to a bone, select them with Lasso (3), pick the bone, and click Bind in the options bar above the canvas.",
                )}
              </p>
              <p className="hint binding-count">
                {t("{bound} of {total} points bound", {
                  bound: boundCount,
                  total: pointIds.length,
                })}
                {paintedCount > 0 && t(", {n} with painted weights", { n: paintedCount })}
                {layerBone &&
                  !isFlexi &&
                  boundCount > 0 &&
                  t(" — the layer is bound too, so they move twice")}
              </p>
              <button
                type="button"
                className="wide"
                disabled={pointIds.length === 0}
                title={t("Bind every point to the nearest bone (in the rest pose)")}
                onClick={() => store.execute(autoBindPoints(doc, layer.id))}
              >
                {t("Bind all points to nearest bones")}
              </button>
              <label className="prop-row">
                <span className="prop-label">{t("Weights")}</span>
                <select
                  className="prop-wide"
                  value={paintBone ?? ""}
                  title={t("The bone whose weights the Paint Weights tool (W) shows and paints")}
                  onChange={(e) => editor.setSelectedBone(e.target.value || null)}
                >
                  {paintBone === null && <option value="">{t("Pick a bone to paint")}</option>}
                  {boneOptions}
                </select>
              </label>
              <button
                type="button"
                className="wide"
                disabled={paintedCount === 0}
                title={t(
                  "Remove painted weights (of the selected points, or of all points if none are selected). Flexible layers go back to automatic weights.",
                )}
                onClick={() =>
                  store.execute(
                    clearPointWeights(doc, layer.id, selected.length > 0 ? selected : pointIds),
                  )
                }
              >
                {selected.length > 0
                  ? t("Reset weights of selected points")
                  : t("Reset painted weights")}
              </button>
            </>
          )}
        </>
      )}
    </PanelSection>
  );
}
