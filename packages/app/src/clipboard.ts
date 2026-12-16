import {
  withAutoPivot,
  copyLayer,
  copyShapes,
  createId,
  deleteLayer,
  deleteShapes,
  findLayer,
  locateLayer,
  pasteLayer,
  pasteShapes,
  type Clip,
  type DocumentStore,
} from "@kare/core";
import { selectedShapes, type Editor } from "@kare/tools";
import { t } from "./i18n";

/** Aynı katmana yapıştırılan şekiller aslının üstüne binmesin diye kaydırılır (katman birimi). */
const PASTE_OFFSET = 20;

/**
 * Kopyala / kes / yapıştır / çoğalt. Seçili nokta varsa onları içeren şekiller, yoksa etkin
 * katmanın tamamı kopyalanır. Pano uygulama içidir (aynı sekmede, sayfa yenilenene kadar).
 */
export function createClipboard(store: DocumentStore, editor: Editor) {
  let clip: Clip | null = null;

  /** Şu anki seçimden pano verisi; seçim yoksa etkin katman. */
  const capture = (): Clip | null => {
    const doc = store.getState().doc;
    const { activeLayerId, selection } = editor.getState();
    if (activeLayerId === null) return null;
    const layer = findLayer(doc, activeLayerId);
    if (layer?.type === "vector" && selection.size > 0) {
      const ids = new Set(selectedShapes(layer, selection).map((s) => s.id));
      return copyShapes(doc, layer.id, ids);
    }
    return copyLayer(doc, activeLayerId);
  };

  const paste = (source: Clip, transaction?: string): boolean => {
    const doc = store.getState().doc;
    const { activeLayerId } = editor.getState();
    if (source.kind === "shapes") {
      const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
      if (layer?.type !== "vector" || source.shapes.length === 0) return false;
      const offset = { x: PASTE_OFFSET, y: PASTE_OFFSET };
      const { command, pointIds } = pasteShapes(doc, layer.id, source, offset);
      // Pivot çizimin ortasında kalır (elle ayarlanmadıysa).
      store.execute(withAutoPivot(doc, command, layer.id), transaction);
      editor.setSelection(pointIds);
      return true;
    }
    // Katman, etkin katmanın hemen üstüne (aynı grupta) yapıştırılır.
    const location = activeLayerId === null ? null : locateLayer(doc.layers, activeLayerId);
    const parentId = location?.parent?.id ?? null;
    const index = location ? location.index + 1 : doc.layers.length;
    const { command, layerId } = pasteLayer(doc, source, parentId, index);
    store.execute(command, transaction);
    editor.setActiveLayer(layerId);
    return true;
  };

  /** Kopyalama/kesme iletisi (v2.23: çevrilebilsin diye tam cümleler). */
  const message = (c: Clip, cut: boolean): string => {
    if (c.kind !== "shapes") {
      return cut
        ? t('Cut layer "{name}".', { name: c.layer.name })
        : t('Copied layer "{name}".', { name: c.layer.name });
    }
    const n = c.shapes.length;
    if (cut) return n === 1 ? t("Cut {n} shape.", { n }) : t("Cut {n} shapes.", { n });
    return n === 1 ? t("Copied {n} shape.", { n }) : t("Copied {n} shapes.", { n });
  };

  return {
    hasContent: () => clip !== null,
    canCopy: () => editor.getState().activeLayerId !== null,

    copy(): string | null {
      clip = capture();
      if (!clip) return null;
      return message(clip, false);
    },

    /** Şekil seçili olsa da etkin katmanın tamamını kopyalar (katmanın sağ tık menüsü). */
    copyLayer(): string | null {
      const { activeLayerId } = editor.getState();
      const layer = activeLayerId === null ? null : copyLayer(store.getState().doc, activeLayerId);
      if (!layer) return null;
      clip = layer;
      return message(layer, false);
    },

    cut(): string | null {
      clip = capture();
      if (!clip) return null;
      const doc = store.getState().doc;
      const { activeLayerId } = editor.getState();
      if (activeLayerId === null) return null;
      if (clip.kind === "shapes") {
        store.execute(
          withAutoPivot(
            doc,
            deleteShapes(doc, activeLayerId, new Set(clip.shapes.map((s) => s.id))),
            activeLayerId,
          ),
        );
        editor.clearSelection();
      } else {
        store.execute(deleteLayer(doc, activeLayerId));
      }
      return message(clip, true);
    },

    paste(): boolean {
      return clip !== null && paste(clip);
    },

    /** Kopyala + yapıştır tek adımda; panoya dokunmaz. */
    duplicate(): boolean {
      const source = capture();
      return source !== null && paste(source, createId("tx"));
    },
  };
}

export type Clipboard = ReturnType<typeof createClipboard>;
