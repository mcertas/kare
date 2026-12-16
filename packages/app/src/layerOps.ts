import {
  addLayer,
  canGroupLayer,
  centeredTransform,
  convertToSymbol,
  convertToSymbolIssues,
  copyLayer,
  createGroupLayer,
  createImageLayer,
  createShapeEmitterLayer,
  findLayer,
  createVectorLayer,
  deleteLayer,
  groupLayer,
  locateLayer,
  nextLayerName,
  pasteLayer,
  type DocumentStore,
  type Layer,
} from "@kare/core";
import { selectedShapes, type Editor } from "@kare/tools";
import { askConfirm, showAlert } from "./components/ConfirmDialog";
import { t, translate } from "./i18n";
import { pickFile } from "./pickFile";

/**
 * Katman işlemleri (v2.16): hem katman panelinin düğmeleri hem Layer menüsü bunları kullanır.
 * Her biri deponun o anki dokümanıyla ve editörün etkin katmanıyla çalışır; sembol ya da aksiyon
 * düzenlenirken `store` onun görünümüdür.
 */
export interface LayerOps {
  /** Yeni katmanı etkin katmanın hemen üstüne ekler ve etkin yapar. */
  insert(layer: Layer): void;
  /** Yeni katmanın pivotu doküman merkezinde. */
  centered<T extends Layer>(layer: T): T;
  /** PNG ya da JPG seçtirip sayfaya sığdırılmış resim katmanı ekler. */
  importImage(): Promise<void>;
  newVectorLayer(): void;
  newGroup(): void;
  duplicate(): void;
  remove(): void;
  /** Etkin katmanı yeni bir grubun içine alır. */
  group(): void;
  canGroup(): boolean;
  /** Etkin katmanı sembole çevirir; engel varsa söyler, uyarı varsa sorar. */
  convertToSymbol(): Promise<void>;
  hasLayer(): boolean;
  /** Seçili şekillerden doğan parçacıklar (v2.24): yeni parçacık katmanı, kaynağın üstünde. */
  emitFromShapes(): void;
  canEmitFromShapes(): boolean;
}

function readImage(file: File): Promise<{ src: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file"));
    reader.onload = () => {
      const src = String(reader.result);
      createImageBitmap(file).then((bitmap) => {
        resolve({ src, width: bitmap.width, height: bitmap.height });
        bitmap.close();
      }, reject);
    };
    reader.readAsDataURL(file);
  });
}

export function createLayerOps(store: DocumentStore, editor: Editor): LayerOps {
  const active = () => editor.getState().activeLayerId;
  const doc = () => store.getState().doc;
  const centered = <T extends Layer>(layer: T): T => ({
    ...layer,
    transform: centeredTransform(doc().meta),
  });

  const insert = (layer: Layer) => {
    const d = doc();
    const id = active();
    const location = id === null ? null : locateLayer(d.layers, id);
    const parentId = location?.parent?.id ?? null;
    const index = location ? location.index + 1 : d.layers.length;
    store.execute(addLayer(d, layer, parentId, index));
    editor.setActiveLayer(layer.id);
  };

  /** Etkin vektör katmanı ve seçili şekilleri; yoksa `null`. */
  const shapeSource = () => {
    const id = active();
    const layer = id === null ? undefined : findLayer(doc(), id);
    if (layer?.type !== "vector") return null;
    const shapes = selectedShapes(layer, editor.getState().selection);
    return shapes.length > 0 ? { layer, shapes } : null;
  };

  return {
    insert,
    centered,
    importImage: async () => {
      const file = await pickFile("image/png,image/jpeg");
      if (!file) return;
      try {
        const { src, width, height } = await readImage(file);
        const { meta } = doc();
        // Dokümana sığacak kadar küçült ve ortala; pivot resmin merkezinde.
        const scale = Math.min(1, meta.width / width, meta.height / height);
        insert({
          ...createImageLayer(file.name, src, width, height),
          transform: {
            x: (meta.width - width) / 2,
            y: (meta.height - height) / 2,
            rotation: 0,
            scaleX: scale,
            scaleY: scale,
            pivotX: width / 2,
            pivotY: height / 2,
          },
        });
      } catch {
        await showAlert(t("Couldn't open the image. Choose a PNG or JPG file."));
      }
    },
    hasLayer: () => active() !== null,
    canEmitFromShapes: () => shapeSource() !== null,
    emitFromShapes: () => {
      const source = shapeSource();
      if (!source) return;
      const name = nextLayerName(doc().layers, "Particles");
      const layer = createShapeEmitterLayer(name, source.layer, source.shapes, doc().meta);
      if (layer) insert(layer);
    },
    newVectorLayer: () => insert(centered(createVectorLayer(nextLayerName(doc().layers, "Layer")))),
    newGroup: () => insert(centered(createGroupLayer(nextLayerName(doc().layers, "Group")))),
    duplicate: () => {
      const id = active();
      if (id === null) return;
      const d = doc();
      const clip = copyLayer(d, id);
      const location = locateLayer(d.layers, id);
      if (!clip || !location) return;
      const { command, layerId } = pasteLayer(
        d,
        clip,
        location.parent?.id ?? null,
        location.index + 1,
      );
      store.execute(command);
      editor.setActiveLayer(layerId);
    },
    remove: () => {
      const id = active();
      if (id !== null && locateLayer(doc().layers, id)) store.execute(deleteLayer(doc(), id));
    },
    canGroup: () => {
      const id = active();
      return id !== null && canGroupLayer(doc(), id);
    },
    group: () => {
      const id = active();
      if (id === null || !canGroupLayer(doc(), id)) return;
      const { command, layerId } = groupLayer(doc(), id, nextLayerName(doc().layers, "Group"));
      store.execute(command);
      editor.setActiveLayer(layerId);
    },
    convertToSymbol: async () => {
      const id = active();
      if (id === null) return;
      const { blocking, warnings } = convertToSymbolIssues(doc(), id);
      if (blocking.length > 0) {
        await showAlert(blocking.map((b) => translate(b)).join(" "));
        return;
      }
      if (warnings.length > 0) {
        const ok = await askConfirm(
          `${warnings.map((w) => translate(w)).join(" ")} ${t("Convert to a symbol anyway?")}`,
          {
            confirm: t("Convert"),
          },
        );
        if (!ok) return;
      }
      const { command, instanceId } = convertToSymbol(doc(), id);
      store.execute(command);
      editor.setActiveLayer(instanceId);
    },
  };
}
