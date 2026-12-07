import type { Command } from "../command";
import type {
  DocumentPalette,
  KareDocument,
  Layer,
  PaletteSet,
  PaletteSwatch,
  Shape,
} from "../document";
import { createId, type Id } from "../ids";
import { patchDocument } from "./animation";

// Renk paleti (v2.26): adlı renk örnekleri ve renk takımları. Bir şeklin dolgusu ya da çizgisi bir
// örneğe bağlıysa (`fillSwatch`, `strokeSwatch`) rengi o örneğin etkin takımdaki rengidir; şeklin
// `fill`/`stroke`'u bu rengin kopyasıdır ve örneğin rengi ya da etkin takım değişince bütün
// sahnelerde ve sembollerde birlikte güncellenir. Komutlar geri alınabilir.

const HEX = /^#[0-9a-f]{6}$/i;

/** Etkin takımda örneğin rengi; örnek ya da palet yoksa `undefined`. */
export function swatchColor(doc: KareDocument, swatchId: Id): string | undefined {
  const palette = doc.palette;
  if (!palette) return undefined;
  return palette.sets.find((s) => s.id === palette.active)?.colors[swatchId];
}

/** Şekillerin bağlı renklerini `colorOf`'a göre günceller; değişmeyen nesneler aynı kalır. */
function recolorShape(shape: Shape, colorOf: (id: Id) => string | undefined): Shape {
  const { fillSwatch, strokeSwatch } = shape.style;
  const fill = fillSwatch ? colorOf(fillSwatch) : undefined;
  const stroke = strokeSwatch ? colorOf(strokeSwatch) : undefined;
  const fillChanges = fill !== undefined && shape.style.fill !== fill;
  const strokeChanges = stroke !== undefined && shape.style.stroke !== stroke;
  if (!fillChanges && !strokeChanges) return shape;
  return {
    ...shape,
    style: {
      ...shape.style,
      ...(fillChanges ? { fill } : {}),
      ...(strokeChanges ? { stroke } : {}),
    },
  };
}

/** Bağlantıyı kaldırır (renk olduğu gibi kalır). */
function unlinkShape(shape: Shape, swatchId: Id): Shape {
  const { fillSwatch, strokeSwatch } = shape.style;
  if (fillSwatch !== swatchId && strokeSwatch !== swatchId) return shape;
  const style = { ...shape.style };
  if (fillSwatch === swatchId) delete (style as { fillSwatch?: Id }).fillSwatch;
  if (strokeSwatch === swatchId) delete (style as { strokeSwatch?: Id }).strokeSwatch;
  return { ...shape, style };
}

/** Katman ağacındaki bütün vektör şekillerine `map` uygular. */
function mapShapes(layers: readonly Layer[], map: (shape: Shape) => Shape): readonly Layer[] {
  let changed = false;
  const next = layers.map((layer): Layer => {
    switch (layer.type) {
      case "vector": {
        const shapes = layer.shapes.map(map);
        if (shapes.every((s, i) => s === layer.shapes[i])) return layer;
        changed = true;
        return { ...layer, shapes };
      }
      case "group":
      case "bone":
      case "switch":
      case "warp": {
        const children = mapShapes(layer.children, map);
        if (children === layer.children) return layer;
        changed = true;
        return { ...layer, children };
      }
      default:
        return layer;
    }
  });
  return changed ? next : layers;
}

/** Bütün sahnelerin ve sembollerin şekillerine `map` uygulanmış doküman alanları. */
function mapAllShapes(doc: KareDocument, map: (shape: Shape) => Shape): Partial<KareDocument> {
  const layers = mapShapes(doc.layers, map);
  const symbols = doc.symbols?.map((symbol) => {
    const symbolLayers = mapShapes(symbol.layers, map);
    return symbolLayers === symbol.layers ? symbol : { ...symbol, layers: symbolLayers };
  });
  const scenes = doc.scenes?.map((scene) => {
    if (!scene.content) return scene;
    const sceneLayers = mapShapes(scene.content.layers, map);
    return sceneLayers === scene.content.layers
      ? scene
      : { ...scene, content: { ...scene.content, layers: sceneLayers } };
  });
  return {
    ...(layers !== doc.layers ? { layers } : {}),
    ...(symbols && symbols.some((s, i) => s !== doc.symbols?.[i]) ? { symbols } : {}),
    ...(scenes && scenes.some((s, i) => s !== doc.scenes?.[i]) ? { scenes } : {}),
  };
}

/** Yeni paletin etkin takımının kendi rengiyle bağlı şekilleri günceller. */
function withPalette(doc: KareDocument, name: string, palette: DocumentPalette): Command {
  const active = palette.sets.find((s) => s.id === palette.active);
  const recolored = mapAllShapes(doc, (shape) => recolorShape(shape, (id) => active?.colors[id]));
  return patchDocument(doc, name, { palette, ...recolored });
}

function requireColor(color: string) {
  if (!HEX.test(color)) throw new Error(`Not a #rrggbb color: ${color}`);
}

/** Palet yoksa boş bir "Default" takımla başlar. */
function paletteOf(doc: KareDocument): DocumentPalette {
  if (doc.palette) return doc.palette;
  const set: PaletteSet = { id: createId("pal"), name: "Default", colors: {} };
  return { swatches: [], sets: [set], active: set.id };
}

/** Yeni renk örneği: bütün takımlarda aynı renkle başlar. */
export function addSwatch(
  doc: KareDocument,
  name: string,
  color: string,
  id: Id = createId("sw"),
): Command {
  requireColor(color);
  const palette = paletteOf(doc);
  const swatch: PaletteSwatch = { id, name };
  return patchDocument(doc, "Add color", {
    palette: {
      ...palette,
      swatches: [...palette.swatches, swatch],
      sets: palette.sets.map((s) => ({ ...s, colors: { ...s.colors, [id]: color } })),
    },
  });
}

/** Örneğin adını ve/veya etkin takımdaki rengini değiştirir; bağlı şekiller de değişir. */
export function updateSwatch(
  doc: KareDocument,
  swatchId: Id,
  patch: { readonly name?: string; readonly color?: string },
  transactionName = patch.color !== undefined ? "Change color" : "Rename color",
): Command {
  const palette = doc.palette;
  if (!palette?.swatches.some((s) => s.id === swatchId)) throw new Error(`No swatch ${swatchId}`);
  if (patch.color !== undefined) requireColor(patch.color);
  const next: DocumentPalette = {
    ...palette,
    swatches: palette.swatches.map((s) =>
      s.id === swatchId && patch.name !== undefined ? { ...s, name: patch.name } : s,
    ),
    sets: palette.sets.map((s) =>
      s.id === palette.active && patch.color !== undefined
        ? { ...s, colors: { ...s.colors, [swatchId]: patch.color } }
        : s,
    ),
  };
  return withPalette(doc, transactionName, next);
}

/** Örneği siler; bağlı şekiller rengini korur, bağlantıları kalkar. */
export function deleteSwatch(doc: KareDocument, swatchId: Id): Command {
  const palette = doc.palette;
  if (!palette?.swatches.some((s) => s.id === swatchId)) throw new Error(`No swatch ${swatchId}`);
  const unlinked = mapAllShapes(doc, (shape) => unlinkShape(shape, swatchId));
  return patchDocument(doc, "Delete color", {
    ...unlinked,
    palette: {
      ...palette,
      swatches: palette.swatches.filter((s) => s.id !== swatchId),
      sets: palette.sets.map((s) => ({
        ...s,
        colors: Object.fromEntries(Object.entries(s.colors).filter(([id]) => id !== swatchId)),
      })),
    },
  });
}

/** Etkin takımın kopyasıyla yeni takım açar ve onu etkin yapar (renkler aynı kalır). */
export function addPaletteSet(doc: KareDocument, name: string, id: Id = createId("pal")): Command {
  const palette = paletteOf(doc);
  const active = palette.sets.find((s) => s.id === palette.active);
  const set: PaletteSet = { id, name, colors: { ...(active?.colors ?? {}) } };
  return patchDocument(doc, "Add color set", {
    palette: { ...palette, sets: [...palette.sets, set], active: id },
  });
}

export function renamePaletteSet(doc: KareDocument, setId: Id, name: string): Command {
  const palette = doc.palette;
  if (!palette?.sets.some((s) => s.id === setId)) throw new Error(`No color set ${setId}`);
  return patchDocument(doc, "Rename color set", {
    palette: { ...palette, sets: palette.sets.map((s) => (s.id === setId ? { ...s, name } : s)) },
  });
}

/** Etkin takımı değiştirir: bağlı şekiller o takımın renklerini alır. */
export function setActivePaletteSet(doc: KareDocument, setId: Id): Command {
  const palette = doc.palette;
  if (!palette?.sets.some((s) => s.id === setId)) throw new Error(`No color set ${setId}`);
  return withPalette(doc, "Switch color set", { ...palette, active: setId });
}

/** Takımı siler (en az bir takım kalır); etkinse ilk kalan etkin olur ve renkler ona geçer. */
export function deletePaletteSet(doc: KareDocument, setId: Id): Command {
  const palette = doc.palette;
  if (!palette?.sets.some((s) => s.id === setId)) throw new Error(`No color set ${setId}`);
  if (palette.sets.length <= 1) throw new Error("The palette needs at least one color set");
  const sets = palette.sets.filter((s) => s.id !== setId);
  const active = palette.active === setId ? (sets[0]?.id ?? palette.active) : palette.active;
  return withPalette(doc, "Delete color set", { ...palette, sets, active });
}
