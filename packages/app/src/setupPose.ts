import { findAction, findLayer, rigOf, type Id, type KareDocument } from "@kare/core";

/**
 * 0. kare kemiklerin kurulum (dinlenme) duruşudur: kemikler burada oynatılınca bağlı şekiller
 * onları izlemez (Moho'daki gibi). Kemik katmanında veya altındayken bunu hatırlat.
 */
export function setupPoseBanner(
  doc: KareDocument,
  layerId: Id | null,
  frame: number,
): string | null {
  if (frame !== 0 || layerId === null) return null;
  const layer = findLayer(doc, layerId);
  const inRig = layer?.type === "bone" || rigOf(doc, layerId) !== null;
  return inRig
    ? "Frame 0 · Setup pose: moving bones here does not move bound shapes. Go to frame 1 or later to animate."
    : null;
}

/** Aksiyon düzenlenirken tuvalin üstündeki not (0. karede kilitli olduğunu da söyler). */
export function actionBanner(doc: KareDocument, actionId: Id, frame: number): string | null {
  const action = findAction(doc, actionId);
  if (!action) return null;
  return frame === 0
    ? `Editing action "${action.name}" · Frame 0 is the rest pose and can't be changed. Go to frame 1 or later.`
    : `Editing action "${action.name}" · Changes go into the action. Click Done in Actions to go back.`;
}

/** Sembol düzenlenirken tuvalin üstündeki yazı (v2.0). */
export function symbolBanner(doc: KareDocument, symbolId: Id): string | null {
  const def = doc.symbols?.find((s) => s.id === symbolId);
  if (!def) return null;
  return `Editing symbol "${def.name}" · Changes appear in every instance. Click Done in Symbol to go back.`;
}
