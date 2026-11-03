import { findLayer, rigOf, type Id, type KareDocument } from "@kare/core";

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
