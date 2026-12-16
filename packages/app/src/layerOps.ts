import {
  addLayer,
  canFlexiBind,
  canMoveLayer,
  createBoneLayer,
  createId,
  createSwitchLayer,
  flexiBindLayer,
  flipLayer,
  flipShapes,
  layerKeyFrame,
  moveLayer,
  rigOf,
  ungroupIssue,
  ungroupLayer,
  wrapLayer,
  type ContainerLayer,
  type FlipAxis,
  type Id,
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
  deleteLayers,
  moveLayersIntoRig,
  wrapLayers,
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
import { chosenLayers } from "./markedLayers";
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
  /** Etkin grubu kaldırır, katmanları yerinde kalır; görüntü değişecekse nedenini söyler. */
  ungroup(): void;
  canUngroup(): boolean;
  /** Seçili şekilleri, yoksa etkin katmanı çevirir. */
  flip(axis: FlipAxis): void;
  /**
   * Etkin katmanı iskelete koyar (`rigId` yoksa yeni bir kemik katmanının içine alır);
   * `bend`: kemiklerle bükülsün diye esnek bağlanır. Tek geri alma adımı.
   */
  putInBoneLayer(rigId: Id | null, bend: boolean): void;
  /** Etkin çizimi içinde bulunduğu iskeletin bütün kemiklerine esnek bağlar. */
  bendWithBones(): void;
  canBendWithBones(): boolean;
  /** Etkin katmanı kare kare çizime çevirir: yeni bir switch katmanının ilk çizimi olur. */
  toFrameByFrame(): void;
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

  /** İskeletin içinde olup henüz esnek bağlanmamış etkin çizim. */
  const bendable = () => {
    const id = active();
    const rig = id === null ? null : rigOf(doc(), id);
    if (id === null || !rig || rig.bones.length === 0 || rig.flexiBindings?.[id] !== undefined)
      return null;
    return canFlexiBind(findLayer(doc(), id)) ? id : null;
  };

  const wrapMany = (ids: ReadonlySet<Id>, container: ContainerLayer, label: string) => {
    const command = wrapLayers(doc(), ids, container, label);
    if (!command) return;
    store.execute(command);
    editor.setActiveLayer(container.id);
  };

  /** Etkin katmanı boş bir kabın içine alır ve kabı etkin yapar. */
  const wrap = (container: ContainerLayer, label: string) => {
    const id = active();
    if (id === null || !canGroupLayer(doc(), id)) return;
    const { command, layerId } = wrapLayer(doc(), id, container, label);
    store.execute(command);
    editor.setActiveLayer(layerId);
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
      const ids = chosenLayers(store, editor);
      const id = active();
      if (ids.size > 1) store.execute(deleteLayers(doc(), ids));
      else if (id !== null && locateLayer(doc().layers, id)) store.execute(deleteLayer(doc(), id));
    },
    canGroup: () => {
      const id = active();
      return id !== null && canGroupLayer(doc(), id);
    },
    group: () => {
      const ids = chosenLayers(store, editor);
      if (ids.size > 1) {
        wrapMany(ids, createGroupLayer(nextLayerName(doc().layers, "Group")), "Group layers");
        return;
      }
      const id = active();
      if (id === null || !canGroupLayer(doc(), id)) return;
      const { command, layerId } = groupLayer(doc(), id, nextLayerName(doc().layers, "Group"));
      store.execute(command);
      editor.setActiveLayer(layerId);
    },
    canUngroup: () => {
      const id = active();
      return id !== null && findLayer(doc(), id)?.type === "group";
    },
    ungroup: () => {
      const id = active();
      if (id === null || findLayer(doc(), id)?.type !== "group") return;
      const issue = ungroupIssue(doc(), id);
      if (issue) {
        void showAlert(translate(issue));
        return;
      }
      const { command, layerIds } = ungroupLayer(doc(), id);
      store.execute(command);
      const top = layerIds.at(-1);
      if (top !== undefined) editor.setActiveLayer(top);
    },
    flip: (axis) => {
      const id = active();
      const layer = id === null ? undefined : findLayer(doc(), id);
      if (!layer) return;
      const { selection, frame, actionId } = editor.getState();
      const at = actionId === null ? layerKeyFrame(doc(), layer.id, frame) : frame;
      const shapes = layer.type === "vector" ? selectedShapes(layer, selection) : [];
      store.execute(
        shapes.length > 0
          ? flipShapes(doc(), layer.id, new Set(shapes.map((s) => s.id)), axis, at)
          : flipLayer(doc(), layer.id, axis, at),
      );
    },
    putInBoneLayer: (rigId, bend) => {
      const id = active();
      if (id === null) return;
      const ids = chosenLayers(store, editor);
      if (ids.size > 1) {
        if (rigId === null) {
          const rig = centered(createBoneLayer(nextLayerName(doc().layers, "Skeleton")));
          wrapMany(ids, rig, "Put in new bone layer");
        } else {
          store.execute(moveLayersIntoRig(doc(), ids, rigId, bend));
        }
        return;
      }
      if (rigId === null) {
        wrap(
          centered(createBoneLayer(nextLayerName(doc().layers, "Skeleton"))),
          "Put in new bone layer",
        );
        return;
      }
      const rig = findLayer(doc(), rigId);
      if (rig?.type !== "bone" || !canMoveLayer(doc(), id, rigId, "into")) return;
      const transaction = createId("tx");
      store.execute(moveLayer(doc(), id, rigId, "into"), transaction);
      if (bend && rig.bones.length > 0 && canFlexiBind(findLayer(doc(), id))) {
        store.execute(flexiBindLayer(doc(), id, null), transaction);
      }
      editor.setActiveLayer(id);
    },
    canBendWithBones: () => bendable() !== null,
    bendWithBones: () => {
      const id = bendable();
      if (id !== null) store.execute(flexiBindLayer(doc(), id, null));
    },
    toFrameByFrame: () => {
      const id = active();
      if (id === null) return;
      wrap(
        centered(createSwitchLayer(nextLayerName(doc().layers, "Frame by frame"))),
        "Convert to frame-by-frame",
      );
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
