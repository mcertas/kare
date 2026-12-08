// Fırça içe aktarma akışı (v2.26): Fırçalar paneli, Dosya menüsü ve sürükle-bırak aynı yolu
// kullanır. Photoshop (.abr) ve Procreate (.brush, .brushset) setleri seçtirilip eklenir; görüntü
// dosyası tek fırça olur.

import { addBrush, type DocumentStore, type StrokeBrush } from "@kare/core";
import { decodePng, readBrushFile } from "./brushImport";
import { largeFileMessage } from "./fileLimits";
import { addConvertedBrushes } from "./import/brushSet";
import type { ConvertedBrush } from "./import/brushTips";
import { askBrushSet } from "./components/BrushSetDialog";
import { t } from "./i18n";

/** Fırça seti dosyaları (Photoshop, Procreate). */
export const BRUSH_SET_ACCEPT = ".abr,.brush,.brushset";
/** Fırçaya çevrilebilen görüntüler. */
export const BRUSH_IMAGE_ACCEPT = "image/png,image/webp,image/gif,image/jpeg";

/** Dosya adı bir fırça seti mi (.abr, .brush, .brushset)? */
export function isBrushSetFile(name: string): boolean {
  return /\.(abr|brush|brushset)$/i.test(name);
}

/** Dosya fırçaya çevrilebilen bir görüntü mü? */
export function isBrushImageFile(file: { name: string; type: string }): boolean {
  return (
    /^image\/(png|webp|gif|jpeg)$/.test(file.type) || /\.(png|webp|gif|jpe?g)$/i.test(file.name)
  );
}

/** İçe aktarmanın sonucu: eklenen fırçalar ve bildirim; vazgeçilirse `null`. */
export type BrushImportResult =
  | { readonly ok: true; readonly brushes: readonly StrokeBrush[]; readonly text: string }
  | { readonly ok: false; readonly error: string };

function addedText(count: number): string {
  return count === 1 ? t("Added 1 brush.") : t("Added {count} brushes.", { count });
}

/**
 * Fırça seti dosyasını okur; birden çok fırça varsa hangilerinin ekleneceğini sorar ve seçilenleri
 * projeye ekler. Kullanıcı vazgeçerse `null`.
 */
export async function importBrushSet(
  store: DocumentStore,
  file: File,
): Promise<BrushImportResult | null> {
  const tooLarge = largeFileMessage(file);
  if (tooLarge) return { ok: false, error: tooLarge };
  let brushes: ConvertedBrush[];
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.abr$/i.test(file.name)) {
      // Okuyucu (ag-psd) yalnızca gerekince yüklenir.
      const { readAbrBrushes } = await import("./import/abr");
      brushes = readAbrBrushes(bytes);
    } else {
      const { readProcreateBrushes } = await import("./import/procreate");
      brushes = await readProcreateBrushes(bytes, decodePng);
    }
  } catch {
    return {
      ok: false,
      error: t("Couldn't read {file} as Photoshop or Procreate brushes.", { file: file.name }),
    };
  }
  if (brushes.length === 0) {
    return { ok: false, error: t("{file} has no brushes kare can use.", { file: file.name }) };
  }
  const chosen = brushes.length === 1 ? [0] : await askBrushSet(file.name, brushes);
  if (!chosen || chosen.length === 0) return null;
  const added = addConvertedBrushes(
    store,
    chosen.flatMap((i) => brushes[i] ?? []),
  );
  return { ok: true, brushes: added, text: addedText(added.length) };
}

/** Görüntü dosyasından fırça yapıp projeye ekler. */
export async function importBrushImage(
  store: DocumentStore,
  file: File,
): Promise<BrushImportResult> {
  try {
    const imported = await readBrushFile(file);
    store.execute(addBrush(store.getState().doc, imported));
    return {
      ok: true,
      brushes: [{ id: imported.id, settings: imported.defaults }],
      text: addedText(1),
    };
  } catch {
    return { ok: false, error: t("Couldn't read {file} as an image.", { file: file.name }) };
  }
}

/** Dosyanın türüne göre set ya da görüntü olarak içe aktarır; ikisi de değilse hata. */
export async function importBrushFile(
  store: DocumentStore,
  file: File,
): Promise<BrushImportResult | null> {
  if (isBrushSetFile(file.name)) return importBrushSet(store, file);
  if (isBrushImageFile(file)) return importBrushImage(store, file);
  return {
    ok: false,
    error: t("{file} isn't a brush file. kare imports .abr, .brush, .brushset and images.", {
      file: file.name,
    }),
  };
}
