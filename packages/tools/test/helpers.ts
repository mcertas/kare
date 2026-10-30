import {
  createDocument,
  createDocumentStore,
  findLayer,
  type DocumentStore,
  type PathPoint,
  type Shape,
} from "@kare/core";
import { createDefaultTools, createEditor, type Editor, type EditorPointerEvent } from "../src";

export interface Harness {
  store: DocumentStore;
  editor: Editor;
  /** Etkin katmanın şekilleri. */
  shapes(): readonly Shape[];
  /** Etkin katmandaki şeklin tüm konturlarındaki noktalar. */
  points(shapeIndex?: number): readonly PathPoint[];
  click(x: number, y: number, mods?: Partial<EditorPointerEvent>): void;
  drag(from: [number, number], to: [number, number], mods?: Partial<EditorPointerEvent>): void;
  key(key: string, mods?: { shiftKey?: boolean; modKey?: boolean }): boolean;
  undoSteps(): number;
}

/** Zoom 1'de (1 piksel = 1 birim) gerçek editörü süren test düzeneği. */
export function createHarness(): Harness {
  const store = createDocumentStore(createDocument());
  const editor = createEditor(store, createDefaultTools());

  const event = (
    x: number,
    y: number,
    mods: Partial<EditorPointerEvent> = {},
  ): EditorPointerEvent => ({
    point: { x, y },
    pixelSize: 1,
    shiftKey: false,
    altKey: false,
    modKey: false,
    ...mods,
  });

  const shapes = (): readonly Shape[] => {
    const id = editor.getState().activeLayerId;
    const layer = id === null ? undefined : findLayer(store.getState().doc, id);
    return layer?.type === "vector" ? layer.shapes : [];
  };

  return {
    store,
    editor,
    shapes,
    points: (shapeIndex = 0) => shapes()[shapeIndex]?.contours.flatMap((c) => c.points) ?? [],
    click(x, y, mods) {
      editor.pointerDown(event(x, y, mods));
      editor.pointerUp(event(x, y, mods));
    },
    drag([x1, y1], [x2, y2], mods) {
      editor.pointerDown(event(x1, y1, mods));
      // Gerçek sürükleme gibi ara adımlar.
      for (let i = 1; i <= 10; i++) {
        editor.pointerMove(event(x1 + ((x2 - x1) * i) / 10, y1 + ((y2 - y1) * i) / 10, mods));
      }
      editor.pointerUp(event(x2, y2, mods));
    },
    key(key, mods = {}) {
      return editor.keyDown({ key, shiftKey: false, altKey: false, modKey: false, ...mods });
    },
    undoSteps: () => store.getState().past.length,
  };
}
