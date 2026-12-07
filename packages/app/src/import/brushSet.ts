import {
  addBrush,
  addTexture,
  createDocumentBrush,
  createDocumentTexture,
  createId,
  type BrushSettings,
  type DocumentStore,
  type StrokeBrush,
} from "@kare/core";
import { alphaToPngUrl, patternToPngUrl, type ConvertedBrush } from "./brushTips";

// Dışarıdan okunan fırça setini dokümana ekler (v2.26; .abr, sonra Procreate). Her fırçanın
// ucu, varsa ikili fırçasının ikinci ucu ve dokusunun deseni dokümana girer; aynı desen bir kez
// eklenir. Hepsi tek geri alma adımıdır.

/** Eklenen fırçalar (sırasıyla); ilki seçilir. */
export function addConvertedBrushes(
  store: DocumentStore,
  brushes: readonly ConvertedBrush[],
): StrokeBrush[] {
  const transaction = createId("tx");
  const textures = new Map<string, string>();
  const added: StrokeBrush[] = [];
  for (const brush of brushes) {
    let settings: BrushSettings = brush.settings;
    const pattern = brush.pattern;
    if (pattern && settings.grain) {
      let textureId = textures.get(pattern.id);
      if (!textureId) {
        const texture = createDocumentTexture(
          pattern.name || brush.name,
          patternToPngUrl(pattern),
          pattern.width,
          pattern.height,
        );
        store.execute(addTexture(store.getState().doc, texture), transaction);
        textureId = texture.id;
        textures.set(pattern.id, textureId);
      }
      settings = { ...settings, grain: { ...settings.grain, textureId } };
    }
    if (brush.dualTip && settings.dual) {
      const tip = createDocumentBrush(
        `${brush.name} (dual tip)`,
        alphaToPngUrl(brush.dualTip),
        brush.dualTip.width,
        brush.dualTip.height,
      );
      store.execute(addBrush(store.getState().doc, tip), transaction);
      settings = { ...settings, dual: { ...settings.dual, brushId: tip.id } };
    }
    const own = {
      ...createDocumentBrush(
        brush.name,
        alphaToPngUrl(brush.tip),
        brush.tip.width,
        brush.tip.height,
      ),
      defaults: settings,
    };
    store.execute(addBrush(store.getState().doc, own), transaction);
    added.push({ id: own.id, settings });
  }
  return added;
}
