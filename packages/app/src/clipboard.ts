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
  layerKeyFrame,
  mirrorPose,
  setShapeStyle,
  writePose,
  type Clip,
  type DocumentStore,
  type GradientFill,
  type PoseValues,
  type Shape,
  type ShapeStyle,
} from "@kare/core";
import type { Rect } from "@kare/geometry";
import { selectedShapes, type Editor } from "@kare/tools";
import { t } from "./i18n";

/** Aynı katmana yapıştırılan şekiller aslının üstüne binmesin diye kaydırılır (katman birimi). */
const PASTE_OFFSET = 20;

/** Stilin, olmadığında yapıştırılan şekilden de kalkan isteğe bağlı alanları. */
const OPTIONAL_STYLE: readonly (keyof ShapeStyle)[] = [
  "brush",
  "wobble",
  "fillGradient",
  "fillTexture",
  "fillSwatch",
  "strokeSwatch",
];

/** Şeklin noktalarının kutusu (gradyanı yeni şekle oturtmak için). */
function shapeBox(shape: Shape): Rect {
  const points = shape.contours.flatMap((c) => c.points);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Gradyan katman koordinatındadır: kaynak şekildeki yerini hedef şekilde de alır. */
function fitGradient(gradient: GradientFill, from: Rect, to: Rect): GradientFill {
  const map = (p: { readonly x: number; readonly y: number }) => ({
    x: to.x + (from.width > 0 ? (p.x - from.x) / from.width : 0.5) * to.width,
    y: to.y + (from.height > 0 ? (p.y - from.y) / from.height : 0.5) * to.height,
  });
  return { ...gradient, from: map(gradient.from), to: map(gradient.to) };
}

/**
 * Kopyala / kes / yapıştır / çoğalt. Seçili nokta varsa onları içeren şekiller, yoksa etkin
 * katmanın tamamı kopyalanır. Pano uygulama içidir (aynı sekmede, sayfa yenilenene kadar).
 */
export function createClipboard(store: DocumentStore, editor: Editor) {
  let clip: Clip | null = null;
  let style: { look: Partial<ShapeStyle>; box: Rect } | null = null;
  let pose: PoseValues | null = null;

  /** Etkin katmanın seçili şekilleri. */
  const shapes = (): Shape[] => {
    const { activeLayerId, selection } = editor.getState();
    const layer = activeLayerId === null ? null : findLayer(store.getState().doc, activeLayerId);
    return layer?.type === "vector" ? selectedShapes(layer, selection) : [];
  };
  const rig = () => {
    const { activeLayerId } = editor.getState();
    const layer = activeLayerId === null ? null : findLayer(store.getState().doc, activeLayerId);
    return layer?.type === "bone" ? layer : null;
  };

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
    /** Stil panosu (ADR 0084): tıklanan ya da ilk seçili şeklin bu karedeki görünüşü. */
    copyStyle(): string | null {
      const shape = shapes()[0];
      if (!shape) return null;
      const id = editor.getState().activeLayerId;
      const resolved = editor.getScene().layers.find((l) => l.id === id);
      const now =
        resolved?.kind === "vector" ? resolved.shapes.find((x) => x.id === shape.id) : undefined;
      const { strokeStart: _start, strokeEnd: _end, ...look } = shape.style;
      void [_start, _end];
      const { fill, stroke, strokeWidth } = now?.style ?? look;
      style = {
        look: {
          ...look,
          fill,
          stroke,
          strokeWidth,
          // Bu karede canlanan renk palettekinden farklıysa palet bağı taşınmaz.
          ...(fill !== look.fill ? { fillSwatch: undefined } : {}),
          ...(stroke !== look.stroke ? { strokeSwatch: undefined } : {}),
        },
        box: shapeBox(shape),
      };
      return t("Copied style.");
    },
    hasStyle: () => style !== null,
    pasteStyle(): boolean {
      const targets = shapes();
      const { activeLayerId, frame, actionId, interpolation } = editor.getState();
      if (!style || activeLayerId === null || targets.length === 0) return false;
      const doc = store.getState().doc;
      const at = actionId === null ? layerKeyFrame(doc, activeLayerId, frame) : frame;
      const transaction = createId("tx");
      for (const target of targets) {
        const { look, box } = style;
        // Kaynakta olmayan seçenekler (fırça, gradyan, doku…) hedeften de kalkar.
        const patch: Partial<Record<keyof ShapeStyle, unknown>> = {
          ...Object.fromEntries(OPTIONAL_STYLE.map((k) => [k, undefined])),
          ...look,
          ...(look.fillGradient
            ? { fillGradient: fitGradient(look.fillGradient, box, shapeBox(target)) }
            : {}),
        };
        const command = setShapeStyle(
          store.getState().doc,
          activeLayerId,
          new Set([target.id]),
          patch as Partial<ShapeStyle>,
          at,
          interpolation,
        );
        store.execute({ ...command, label: "Paste style" }, transaction);
      }
      return true;
    },

    /** Poz panosu (ADR 0084): etkin iskeletin bu karedeki duruşu. */
    copyPose(): string | null {
      const id = editor.getState().activeLayerId;
      const resolved = editor.getScene().layers.find((l) => l.id === id);
      if (resolved?.kind !== "bone") return null;
      pose = Object.fromEntries(resolved.bones.map((b) => [b.id, b.ownValues]));
      return t("Copied pose.");
    },
    /** Panodaki poz etkin iskeletin mi? */
    canPastePose(): boolean {
      const layer = rig();
      return layer !== null && layer.bones.some((b) => pose?.[b.id] !== undefined);
    },
    pastePose(mirrored: boolean): boolean {
      const layer = rig();
      if (!layer || !pose) return false;
      const doc = store.getState().doc;
      const { frame, actionId, interpolation } = editor.getState();
      const at = actionId === null ? layerKeyFrame(doc, layer.id, frame) : frame;
      store.execute(
        writePose(
          doc,
          layer.id,
          mirrored ? mirrorPose(layer, pose) : pose,
          at,
          mirrored ? "Paste mirrored pose" : "Paste pose",
          interpolation,
        ),
      );
      return true;
    },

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
