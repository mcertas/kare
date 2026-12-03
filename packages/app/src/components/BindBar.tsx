import {
  bindPoints,
  layerPointIds,
  type BoneLayer,
  type DocumentStore,
  type VectorLayer,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";

import { t } from "../i18n";
interface BindBarProps {
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
  layer: VectorLayer;
  rig: BoneLayer;
}

/**
 * Seçenek çubuğunda nokta bağlama (v2.2, Moho'daki gibi): Lasso ya da Select ile noktaları
 * seç, kemiği seç (Ctrl+tıklama ya da listeden), Bind'a tıkla. Unbind seçili noktaların bağını
 * kaldırır.
 */
export function BindBar({ store, editor, editorState, layer, rig }: BindBarProps) {
  const ids = layerPointIds(layer);
  const selected = ids.filter((id) => editorState.selection.has(id));
  const boneId = rig.bones.some((b) => b.id === editorState.selectedBoneId)
    ? editorState.selectedBoneId
    : null;
  const bindings = rig.pointBindings ?? {};
  const bound = selected.filter((id) => bindings[id] !== undefined).length;

  return (
    <div className="bind-bar" role="group" aria-label={t("Bind points")}>
      <span className="bind-count">
        {selected.length === 0
          ? t("Select points")
          : `${selected.length} point${selected.length === 1 ? "" : "s"}${bound > 0 ? ` (${bound} bound)` : ""}`}
      </span>
      <span aria-hidden="true">→</span>
      <select
        aria-label={t("Bone")}
        title={t("The bone to bind to (or Ctrl+click a bone on the canvas)")}
        value={boneId ?? ""}
        onChange={(e) => editor.setSelectedBone(e.target.value === "" ? null : e.target.value)}
      >
        <option value="">{t("Pick a bone")}</option>
        {rig.bones.map((bone) => (
          <option key={bone.id} value={bone.id}>
            {bone.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={selected.length === 0 || boneId === null}
        title={t(
          "Bind the selected points to the bone: they move with it (their place in the setup pose, frame 0, is kept)",
        )}
        onClick={() => {
          if (boneId === null) return;
          store.execute(bindPoints(store.getState().doc, layer.id, selected, boneId));
        }}
      >
        {t("Bind")}
      </button>
      <button
        type="button"
        disabled={bound === 0}
        title={t("Remove the bone binding of the selected points")}
        onClick={() => store.execute(bindPoints(store.getState().doc, layer.id, selected, null))}
      >
        {t("Unbind")}
      </button>
    </div>
  );
}
