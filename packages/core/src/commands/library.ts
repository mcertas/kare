import type { Command } from "../command";
import type { Action, Animation, KareDocument, Layer, StyleChannels } from "../document";
import { EMPTY_ANIMATION } from "../document";
import { createId, type Id } from "../ids";
import { flattenLayers, layerPointIds } from "../layers";
import { patchDocument } from "./animation";
import { copyLayer, pasteLayer, type PasteMaps } from "./clipboard";
import { nestedSymbols } from "./symbols";

// İçerik kütüphanesi: bir katman (karakter, dekor) içindekiler, animasyonu, kullandığı fırça
// ve dokular ve onu etkileyen aksiyonlarla birlikte tek katmanlı küçük bir doküman olarak
// paketlenir. Paket sıradan bir dokümandır: aynı şemayla doğrulanır, `.kare` gibi kaydedilir.

function pick<T>(record: Readonly<Record<Id, T>> | undefined, ids: ReadonlySet<Id>) {
  return Object.fromEntries(Object.entries(record ?? {}).filter(([id]) => ids.has(id)));
}

/** Animasyonun yalnızca verilen katman, nokta, kemik ve şekil kimliklerine ait kanalları. */
function pickAnimation(
  animation: Animation,
  ids: {
    layers: ReadonlySet<Id>;
    points: ReadonlySet<Id>;
    bones: ReadonlySet<Id>;
    shapes: ReadonlySet<Id>;
  },
): Animation {
  const shapes = pick(animation.shapes, ids.shapes);
  const boneParents = pick(animation.boneParents, ids.bones);
  const layerOrder = pick(animation.layerOrder, ids.layers);
  const visibility = pick(animation.visibility, new Set([...ids.layers, ...ids.bones]));
  return {
    ...(Object.keys(visibility).length > 0 ? { visibility } : {}),
    ...(Object.keys(layerOrder).length > 0 ? { layerOrder } : {}),
    ...(Object.keys(boneParents).length > 0 ? { boneParents } : {}),
    layers: pick(animation.layers, ids.layers),
    points: pick(animation.points, ids.points),
    switches: pick(animation.switches, ids.layers),
    bones: pick(animation.bones, ids.bones),
    ...(Object.keys(shapes).length > 0 ? { shapes } : {}),
  };
}

const isEmpty = (animation: Animation) =>
  [animation.layers, animation.points, animation.bones, animation.shapes ?? {}].every(
    (group) => Object.keys(group).length === 0,
  );

/**
 * Katmanı kütüphane paketine çevirir: yalnızca bu katmanı (ve altındakileri) içeren doküman.
 * Şekillerin fırçaları ve dokuları ile katmanı etkileyen aksiyonlar (kanalları katmanın içine
 * kırpılmış olarak) pakete girer; klipler, ses ve işaretçiler girmez.
 */
export function packageLayer(doc: KareDocument, layerId: Id): KareDocument | null {
  const clip = copyLayer(doc, layerId);
  if (!clip) return null;
  const subtree = flattenLayers([clip.layer]).map((entry) => entry.layer);
  // Bağlı semboller (v2.0) pakete girer; içlerindeki fırça ve dokular da. İç içe semboller
  // (v2.4) de: örneği olan sembolün içindeki semboller, her derinlikte.
  const symbolIds = new Set(subtree.flatMap((l) => (l.type === "symbol" ? [l.symbolId] : [])));
  for (const id of [...symbolIds]) for (const inner of nestedSymbols(doc, id)) symbolIds.add(inner);
  const symbols = (doc.symbols ?? []).filter((d) => symbolIds.has(d.id));
  const content = [
    ...subtree,
    ...symbols.flatMap((d) => flattenLayers(d.layers).map((entry) => entry.layer)),
  ];
  const shapes = content.flatMap((l) => (l.type === "vector" ? l.shapes : []));
  const ids = {
    layers: new Set(subtree.map((l) => l.id)),
    points: new Set(subtree.flatMap(layerPointIds)),
    bones: new Set(subtree.flatMap((l) => (l.type === "bone" ? l.bones.map((b) => b.id) : []))),
    shapes: new Set(shapes.map((s) => s.id)),
  };
  // İkili fırçanın ikinci ucu da (v2.26) pakete girer.
  const brushIds = new Set(
    shapes.flatMap((s) =>
      s.style.brush
        ? [
            s.style.brush.id,
            ...(s.style.brush.settings.dual ? [s.style.brush.settings.dual.brushId] : []),
          ]
        : [],
    ),
  );
  // Dolgu dokuları ve fırça dokuları (v2.26) birlikte taşınır.
  const textureIds = new Set(
    shapes.flatMap((s) => [
      ...(s.style.fillTexture ? [s.style.fillTexture.textureId] : []),
      ...(s.style.brush?.settings.grain ? [s.style.brush.settings.grain.textureId] : []),
    ]),
  );
  const actions = doc.actions.flatMap((action): Action[] => {
    const animation = pickAnimation(action.animation, ids);
    const driven = action.driver !== null && ids.bones.has(action.driver.boneId);
    if (isEmpty(animation) && !driven) return [];
    return [{ ...action, animation, driver: driven ? action.driver : null }];
  });
  const textures = (doc.textures ?? []).filter((t) => textureIds.has(t.id));
  return {
    formatVersion: doc.formatVersion,
    id: createId("lib"),
    meta: { ...doc.meta, name: clip.layer.name },
    layers: [clip.layer],
    animation: pickAnimation(doc.animation, ids),
    audio: [],
    markers: [],
    actions,
    brushes: doc.brushes.filter((b) => brushIds.has(b.id)),
    ...(textures.length > 0 ? { textures } : {}),
    ...(symbols.length > 0 ? { symbols } : {}),
  };
}

/** Aksiyonun kanallarını ve sürücüsünü yapıştırılan katmanın yeni kimliklerine taşır. */
function remapAction(action: Action, maps: PasteMaps): Action {
  const move = <T>(record: Readonly<Record<Id, T>> | undefined, map: ReadonlyMap<Id, Id>) =>
    Object.fromEntries(
      Object.entries(record ?? {}).flatMap(([id, value]) => {
        const next = map.get(id);
        return next ? [[next, value]] : [];
      }),
    );
  const shapes = move<StyleChannels>(action.animation.shapes, maps.shapes);
  const boneId = action.driver && maps.bones.get(action.driver.boneId);
  return {
    ...action,
    id: createId("act"),
    animation: {
      ...EMPTY_ANIMATION,
      layers: move(action.animation.layers, maps.layers),
      points: move(action.animation.points, maps.points),
      bones: move(action.animation.bones, maps.bones),
      ...(Object.keys(shapes).length > 0 ? { shapes } : {}),
    },
    driver: action.driver && boneId ? { ...action.driver, boneId } : null,
  };
}

/**
 * Kütüphane paketini dokümana ekler: paketin katmanı yeni kimliklerle `parentId` grubunun
 * (kök: `null`) `index` konumuna, aksiyonları yeni kimliklerle sona; dokümanda olmayan fırça
 * ve dokular da eklenir. Tek undo adımı.
 */
export function insertPackage(
  doc: KareDocument,
  pkg: KareDocument,
  parentId: Id | null,
  index: number,
): { command: Command; layerId: Id } {
  const root: Layer | undefined = pkg.layers[0];
  const clip = root && copyLayer(pkg, root.id);
  if (!clip) throw new Error("Library item has no layer");
  const pasted = pasteLayer(doc, clip, parentId, index, false);
  const next = pasted.command.apply(doc);
  const brushes = pkg.brushes.filter((b) => !doc.brushes.some((d) => d.id === b.id));
  const textures = (pkg.textures ?? []).filter(
    (t) => !(doc.textures ?? []).some((d) => d.id === t.id),
  );
  const actions = pkg.actions.map((a) => remapAction(a, pasted.maps));
  // Dokümanda olmayan semboller eklenir; aynı sembol zaten varsa örnek ona bağlanır.
  const symbols = (pkg.symbols ?? []).filter(
    (d) => !(doc.symbols ?? []).some((x) => x.id === d.id),
  );
  return {
    command: patchDocument(doc, `Insert "${root.name}"`, {
      layers: next.layers,
      animation: next.animation,
      ...(actions.length > 0 ? { actions: [...doc.actions, ...actions] } : {}),
      ...(brushes.length > 0 ? { brushes: [...doc.brushes, ...brushes] } : {}),
      ...(textures.length > 0 ? { textures: [...(doc.textures ?? []), ...textures] } : {}),
      ...(symbols.length > 0 ? { symbols: [...(doc.symbols ?? []), ...symbols] } : {}),
    }),
    layerId: pasted.layerId,
  };
}
