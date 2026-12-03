import { rectCorners, transformPoint } from "@kare/geometry";
import { withoutVisibility } from "../visibility";
import { omitKeys, withoutBoneParents, withoutShapeChannels } from "../animation";
import { renameInLayerOrder, withoutLayerOrder } from "../layer-order";
import { renameInSkins } from "./skins";
import type { Command } from "../command";
import {
  IDENTITY_TRANSFORM,
  type Animation,
  type KareDocument,
  type Layer,
  type LayerTransform,
  type SymbolDefinition,
  type SymbolLayer,
} from "../document";
import { createId, type Id } from "../ids";
import {
  findLayer,
  flattenLayers,
  insertLayer,
  isContainer,
  layerLocalBounds,
  layerMatrix,
  layerPointIds,
  locateLayer,
  mapLayer,
  removeLayer,
} from "../layers";
import { findSymbol, symbolDocument } from "../symbol-view";
import { patchDocument } from "./animation";
import { copyLayer, pasteLayer } from "./clipboard";

// Bağlı semboller (v2.0, ADR 0044): sembol oluşturma, örnek ekleme, silme ve "Edit Symbol"
// görünümünün dokümana yazılması.

function requireSymbol(doc: KareDocument, id: Id): SymbolDefinition {
  const def = findSymbol(doc, id);
  if (!def) throw new Error(`Symbol not found: ${id}`);
  return def;
}

const withSymbol = (
  doc: KareDocument,
  id: Id,
  edit: (def: SymbolDefinition) => SymbolDefinition,
): readonly SymbolDefinition[] => (doc.symbols ?? []).map((d) => (d.id === id ? edit(d) : d));

/** Katman listesinin (yerel koordinattaki) ortası; boşsa (0, 0). */
function contentCenter(layers: readonly Layer[], symbols: readonly SymbolDefinition[]) {
  const corners = layers.flatMap((layer) => {
    const bounds = layerLocalBounds(layer, symbols);
    if (!bounds) return [];
    const m = layerMatrix(layer.transform);
    return rectCorners(bounds).map((p) => transformPoint(m, p));
  });
  if (corners.length === 0) return { x: 0, y: 0 };
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/** Sembol örneği: sembolün ortasında pivotla, sembolün adıyla. */
export function createSymbolLayer(
  def: SymbolDefinition,
  symbols: readonly SymbolDefinition[],
  name = def.name,
): SymbolLayer {
  const center = contentCenter(def.layers, symbols);
  const transform: LayerTransform = { ...IDENTITY_TRANSFORM, pivotX: center.x, pivotY: center.y };
  return {
    id: createId("lyr"),
    name,
    visible: true,
    locked: false,
    opacity: 1,
    transform,
    type: "symbol",
    symbolId: def.id,
  };
}

/** Katman ağacındaki ve onun altındaki kimlikler. */
function subtreeIds(layer: Layer) {
  const layers = flattenLayers([layer]).map((e) => e.layer);
  return {
    layers,
    layerIds: layers.map((l) => l.id),
    pointIds: layers.flatMap(layerPointIds),
    boneIds: layers.flatMap((l) => (l.type === "bone" ? l.bones.map((b) => b.id) : [])),
    shapeIds: layers.flatMap((l) => (l.type === "vector" ? l.shapes.map((s) => s.id) : [])),
  };
}

const pick = <T>(record: Readonly<Record<Id, T>> | undefined, ids: readonly Id[]) =>
  Object.fromEntries(ids.flatMap((id) => (record?.[id] ? [[id, record[id]]] : []))) as Record<
    Id,
    T
  >;

/**
 * Katmanın sembol olabilmesi için engeller ve uyarılar. `blocking` doluysa dönüştürülemez;
 * `warnings` kullanıcıya söylenip onayı alınır.
 */
export function convertToSymbolIssues(
  doc: KareDocument,
  layerId: Id,
): { blocking: string[]; warnings: string[] } {
  const location = locateLayer(doc.layers, layerId);
  if (!location) return { blocking: ["Select a layer first."], warnings: [] };
  const blocking: string[] = [];
  const warnings: string[] = [];
  if (location.parent && location.parent.type !== "group") {
    blocking.push(
      "Only a layer at the top level or inside a group can become a symbol; move it out of the bone, switch or warp layer first.",
    );
  }
  // İç içe semboller (v2.4): katman başka sembollerin örneklerini içerebilir; yeni sembol
  // henüz hiçbir yerde olmadığı için döngü oluşamaz.
  const { layerIds, boneIds } = subtreeIds(location.layer);
  const bones = new Set(boneIds);
  const actionBones = doc.actions.some(
    (a) =>
      (a.driver && bones.has(a.driver.boneId)) ||
      Object.keys(a.animation.bones).some((b) => bones.has(b)) ||
      Object.keys(a.animation.layers).some((l) => layerIds.includes(l)),
  );
  if (actionBones) {
    warnings.push(
      "Actions (smart bones) don't work inside a symbol yet; they stay in the project.",
    );
  }
  const bound = location.ancestors.some(
    (a) => a.type === "bone" && layerIds.some((id) => a.layerBindings?.[id] !== undefined),
  );
  if (bound) warnings.push("The layer is bound to a bone; the symbol instance is not bound.");
  return { blocking, warnings };
}

/**
 * Katmanı (ve altındakileri) bağlı sembole çevirir: katman ve kanalları sembolün içine taşınır,
 * yerine sembolün bir örneği konur. Sembolün süresi dokümanın süresidir.
 */
export function convertToSymbol(
  doc: KareDocument,
  layerId: Id,
  name?: string,
): { command: Command; symbolId: Id; instanceId: Id } {
  const location = locateLayer(doc.layers, layerId);
  if (!location) throw new Error(`Layer not found: ${layerId}`);
  const { blocking } = convertToSymbolIssues(doc, layerId);
  if (blocking.length > 0) throw new Error(blocking.join(" "));
  const { layer } = location;
  const { layerIds, pointIds, boneIds, shapeIds } = subtreeIds(layer);
  const a = doc.animation;
  const shapes = pick(a.shapes, shapeIds);
  const boneParents = pick(a.boneParents, boneIds);
  const layerOrder = pick(a.layerOrder, layerIds);
  const visibility = pick(a.visibility, [...layerIds, ...boneIds]);
  const animation: Animation = {
    ...(Object.keys(visibility).length > 0 ? { visibility } : {}),
    layers: pick(a.layers, layerIds),
    points: pick(a.points, pointIds),
    switches: pick(a.switches, layerIds),
    bones: pick(a.bones, boneIds),
    ...(Object.keys(shapes).length > 0 ? { shapes } : {}),
    ...(Object.keys(boneParents).length > 0 ? { boneParents } : {}),
    ...(Object.keys(layerOrder).length > 0 ? { layerOrder } : {}),
  };
  const def: SymbolDefinition = {
    id: createId("sym"),
    name: name ?? layer.name,
    layers: [layer],
    animation,
    duration: Math.max(1, doc.meta.duration),
  };
  const symbols = [...(doc.symbols ?? []), def];
  const instance = createSymbolLayer(def, symbols);
  const withoutOrder = withoutBoneParents(
    withoutShapeChannels(
      {
        ...a,
        layers: omitKeys(a.layers, layerIds),
        points: omitKeys(a.points, pointIds),
        switches: omitKeys(a.switches, layerIds),
        bones: omitKeys(a.bones, boneIds),
      },
      shapeIds,
    ),
    new Set(boneIds),
  );
  // Katmanın üst kaptaki sıra anahtarlarındaki yeri örneğe geçer.
  const rest = renameInLayerOrder(
    withoutVisibility(withoutLayerOrder(withoutOrder, layerIds), [...layerIds, ...boneIds]),
    layerId,
    instance.id,
  );
  const parentId = location.parent?.id ?? null;
  const layers = renameInSkins(
    insertLayer(removeLayer(doc.layers, layerId), parentId, location.index, instance),
    layerId,
    instance.id,
  );
  return {
    command: patchDocument(doc, "Convert to symbol", { layers, animation: rest, symbols }),
    symbolId: def.id,
    instanceId: instance.id,
  };
}

/** Sembolün örnekleri: doküman ağacında ve (v2.4) öteki sembollerin içinde. */
export function symbolInstances(doc: KareDocument, symbolId: Id): SymbolLayer[] {
  return [doc.layers, ...(doc.symbols ?? []).map((d) => d.layers)].flatMap((layers) =>
    flattenLayers(layers).flatMap(({ layer }) =>
      layer.type === "symbol" && layer.symbolId === symbolId ? [layer] : [],
    ),
  );
}

/** Sembolün içinde (iç içe, her derinlikte) örneği olan sembollerin kimlikleri. */
export function nestedSymbols(doc: KareDocument, symbolId: Id): Set<Id> {
  const found = new Set<Id>();
  const visit = (id: Id) => {
    const def = findSymbol(doc, id);
    if (!def) return;
    for (const { layer } of flattenLayers(def.layers)) {
      if (layer.type !== "symbol" || found.has(layer.symbolId)) continue;
      found.add(layer.symbolId);
      visit(layer.symbolId);
    }
  };
  visit(symbolId);
  return found;
}

/**
 * `symbolId` sembolünün bir örneği `intoSymbolId` sembolünün içine konabilir mi (v2.4)? Bir
 * sembol kendisini ya da kendisini içeren bir sembolü içeremez (döngü). Ana doküman: `null`.
 */
export function canNestSymbol(doc: KareDocument, symbolId: Id, intoSymbolId: Id | null): boolean {
  if (intoSymbolId === null) return true;
  return symbolId !== intoSymbolId && !nestedSymbols(doc, symbolId).has(intoSymbolId);
}

/** Sembolün yeni bir örneğini `parentId` grubunun (kök için `null`) `index` konumuna ekler. */
export function insertSymbolInstance(
  doc: KareDocument,
  symbolId: Id,
  parentId: Id | null,
  index: number,
): { command: Command; layerId: Id } {
  const def = requireSymbol(doc, symbolId);
  if (parentId !== null) {
    const parent = findLayer(doc, parentId);
    if (!parent || !isContainer(parent)) throw new Error(`Not a container: ${parentId}`);
  }
  const instance = createSymbolLayer(def, doc.symbols ?? []);
  return {
    command: patchDocument(doc, "Insert symbol", {
      layers: insertLayer(doc.layers, parentId, index, instance),
    }),
    layerId: instance.id,
  };
}

export function renameSymbol(doc: KareDocument, symbolId: Id, name: string): Command {
  requireSymbol(doc, symbolId);
  return patchDocument(doc, "Rename symbol", {
    symbols: withSymbol(doc, symbolId, (d) => ({ ...d, name })),
  });
}

/** Örneğin sembol zamanı bitince başa dönüp dönmeyeceği. */
export function setSymbolLoop(doc: KareDocument, layerId: Id, loop: boolean): Command {
  if (findLayer(doc, layerId)?.type !== "symbol") throw new Error(`Symbol layer not found`);
  return patchDocument(doc, loop ? "Loop symbol" : "Play symbol once", {
    layers: mapLayer(doc.layers, layerId, (l) => {
      if (l.type !== "symbol") return l;
      if (!loop) return { ...l, loop: false };
      const { loop: _removed, ...rest } = l;
      void _removed;
      return rest;
    }),
  });
}

/** Sembolü ve bütün örneklerini (öteki sembollerin içindekiler dahil, v2.4) siler. */
export function deleteSymbol(doc: KareDocument, symbolId: Id): Command {
  requireSymbol(doc, symbolId);
  const instances = symbolInstances(doc, symbolId).map((l) => l.id);
  const without = (from: readonly Layer[]) =>
    instances.reduce((acc, id) => (locateLayer(acc, id) ? removeLayer(acc, id) : acc), from);
  const layers = without(doc.layers);
  const symbols = (doc.symbols ?? [])
    .filter((d) => d.id !== symbolId)
    .map((d) => {
      const inner = without(d.layers);
      if (inner === d.layers) return d;
      return {
        ...d,
        layers: inner,
        animation: { ...d.animation, layers: omitKeys(d.animation.layers, instances) },
      };
    });
  return patchDocument(doc, "Delete symbol", {
    layers,
    animation: {
      ...doc.animation,
      layers: omitKeys(doc.animation.layers, instances),
    },
    symbols,
  });
}

/**
 * "Edit Symbol" görünümünde yapılan değişikliği (`view`) dokümana yazan komut: katmanlar,
 * kanallar ve süre sembole; görünümde değişen fırçalar ve dokular dokümana gider. Görünümde
 * yeni sembol oluştuysa (v2.7: sembol içinde Convert to symbol) sembol listesi de görünümden
 * alınır.
 */
export function commitSymbolView(
  doc: KareDocument,
  symbolId: Id,
  view: KareDocument,
  label: string,
): Command {
  requireSymbol(doc, symbolId);
  const base = view.symbols !== doc.symbols ? { ...doc, symbols: view.symbols } : doc;
  return patchDocument(doc, label, {
    symbols: withSymbol(base, symbolId, (d) => ({
      ...d,
      layers: view.layers,
      animation: view.animation,
      duration: Math.max(1, view.meta.duration),
    })),
    ...(view.brushes !== doc.brushes ? { brushes: view.brushes } : {}),
    ...(view.textures !== doc.textures ? { textures: view.textures } : {}),
  });
}

/**
 * Örneği sembolden ayırır (v2.4): örneğin yerine sembolün katmanlarının yeni kimlikli bir
 * kopyası, örneğin ayarlarını (dönüşüm, saydamlık, efektler, zaman, bağlar, kanallar) alan bir
 * grubun içinde gelir. Grup örneğin kimliğini korur; böylece kemik bağları, katman düzenleri ve
 * örneğin kendi anahtarları aynen kalır. Sembol ve öteki örnekleri değişmez.
 */
export function detachSymbol(
  doc: KareDocument,
  instanceId: Id,
): { command: Command; warnings: string[] } {
  const location = locateLayer(doc.layers, instanceId);
  const instance = location?.layer;
  if (!location || instance?.type !== "symbol") throw new Error(`Symbol layer not found`);
  const def = requireSymbol(doc, instance.symbolId);
  // Sembolün katmanları geçici bir grupta, sembolün kendi kanallarıyla kopyalanır.
  const holderId = "detach-holder";
  const view = { ...symbolDocument(doc, def), layers: [createHolder(holderId, def.layers)] };
  const clip = copyLayer(view, holderId);
  if (!clip) throw new Error("Couldn't copy the symbol");
  const without = { ...doc, layers: removeLayer(doc.layers, instanceId) };
  const parentId = location.parent?.id ?? null;
  const pasted = pasteLayer(without, clip, parentId, location.index, false);
  const next = pasted.command.apply(without);
  const { type: _type, symbolId: _symbolId, loop, ...base } = instance;
  void _type;
  void _symbolId;
  const layers = mapLayer(next.layers, pasted.layerId, (group) =>
    group.type === "group" ? { ...base, type: "group", children: group.children } : group,
  );
  const warnings =
    loop !== false && def.duration < doc.meta.duration
      ? ["The symbol was looping; the detached layers play once."]
      : [];
  return {
    command: patchDocument(doc, "Detach symbol", { layers, animation: next.animation }),
    warnings,
  };
}

function createHolder(id: Id, children: readonly Layer[]): Layer {
  return {
    id,
    name: "",
    visible: true,
    locked: false,
    opacity: 1,
    transform: IDENTITY_TRANSFORM,
    type: "group",
    children,
  };
}
