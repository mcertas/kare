import { layerKeyFrame, resetBoneStretch, type Command, type KareDocument } from "@kare/core";
import type { Editor } from "@kare/tools";

/**
 * Seçili kemiğin bu karedeki esnemesini sıfırlayan komut (v2.27): kemik paneli düğmesi ve
 * Animation → Reset Bone Stretch aynı hesabı kullanır. Kurulum pozunda (0. kare), kemik
 * seçili değilken ya da esneme yokken `null`.
 */
export function boneStretchReset(editor: Editor, doc: KareDocument): Command | null {
  const { activeLayerId, selectedBoneId, actionId, frame, interpolation } = editor.getState();
  if (activeLayerId === null || selectedBoneId === null) return null;
  // Katman zamanı kaydırılmışsa anahtar katmanın kendi karesine yazılır (panelle aynı).
  const keyFrame = actionId === null ? layerKeyFrame(doc, activeLayerId, frame) : frame;
  if (keyFrame === 0) return null;
  const resolved = editor.getScene().layers.find((l) => l.id === activeLayerId);
  if (resolved?.kind !== "bone") return null;
  return resetBoneStretch(
    doc,
    activeLayerId,
    selectedBoneId,
    resolved.bones,
    keyFrame,
    interpolation,
  );
}
