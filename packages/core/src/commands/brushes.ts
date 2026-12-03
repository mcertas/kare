import { DEFAULT_BRUSH_SETTINGS, listBrushes, type BrushDefinition } from "../brush";
import type { Command } from "../command";
import type { BrushSettings, DocumentBrush, KareDocument, Layer } from "../document";
import { createId, type Id } from "../ids";
import { patchDocument } from "./animation";

/** İçe aktarılan fırçanın varsayılan ayarları: Moho'daki gibi desen tekrarı, renklendirilmiş. */
export const IMPORTED_BRUSH_SETTINGS: BrushSettings = {
  ...DEFAULT_BRUSH_SETTINGS,
  spacing: 30,
};

export function createDocumentBrush(
  name: string,
  src: string,
  width: number,
  height: number,
  defaults: BrushSettings = IMPORTED_BRUSH_SETTINGS,
): DocumentBrush {
  return { id: createId("brush"), name, src, width, height, defaults };
}

/** Kullanılabilir bütün fırçalar: yerleşikler (kayıt) ve dokümana gömülü olanlar. */
export function availableBrushes(doc: KareDocument): BrushDefinition[] {
  return [
    ...listBrushes(),
    ...doc.brushes.map(({ id, name, defaults }) => ({ id, name, defaults })),
  ];
}

/** Fırçanın tanımı; ne kayıtta ne dokümanda ise `undefined`. */
export function findBrush(doc: KareDocument, id: string): BrushDefinition | undefined {
  return availableBrushes(doc).find((b) => b.id === id);
}

function requireBrush(doc: KareDocument, brushId: Id): DocumentBrush {
  const brush = doc.brushes.find((b) => b.id === brushId);
  if (!brush) throw new Error(`Brush not found: ${brushId}`);
  return brush;
}

export function addBrush(doc: KareDocument, brush: DocumentBrush): Command {
  return patchDocument(doc, "Import brush", { brushes: [...doc.brushes, brush] });
}

export type BrushPatch = Partial<Pick<DocumentBrush, "name" | "defaults">>;

export function updateBrush(
  doc: KareDocument,
  brushId: Id,
  patch: BrushPatch,
  label = "Edit brush",
): Command {
  requireBrush(doc, brushId);
  return patchDocument(doc, label, {
    brushes: doc.brushes.map((b) => (b.id === brushId ? { ...b, ...patch } : b)),
  });
}

/** Fırçayı kullanan şekillerin fırçası kaldırılır (düz çizgiye döner). */
function withoutBrush(layers: readonly Layer[], brushId: Id): readonly Layer[] {
  return layers.map((layer): Layer => {
    switch (layer.type) {
      case "vector":
        return layer.shapes.some((s) => s.style.brush?.id === brushId)
          ? {
              ...layer,
              shapes: layer.shapes.map((s) => {
                if (s.style.brush?.id !== brushId) return s;
                const { brush: removed, ...style } = s.style;
                void removed;
                return { ...s, style };
              }),
            }
          : layer;
      case "group":
      case "bone":
      case "switch":
      case "warp":
        return { ...layer, children: withoutBrush(layer.children, brushId) };
      case "image":
      case "raster":
      case "symbol":
      case "particles":
        return layer;
    }
  });
}

/** Fırçayı siler; onu kullanan şekiller düz çizgiye döner (geri alınabilir). */
export function deleteBrush(doc: KareDocument, brushId: Id): Command {
  requireBrush(doc, brushId);
  return patchDocument(doc, "Delete brush", {
    brushes: doc.brushes.filter((b) => b.id !== brushId),
    layers: withoutBrush(doc.layers, brushId),
  });
}
