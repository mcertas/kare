import type { Command } from "../command";
import { withoutVisibility } from "../visibility";
import type {
  LayerTransform,
  BlendMode,
  ContainerLayer,
  KareDocument,
  Layer,
  LayerBase,
  FollowPath,
  LayerEffects,
  LayerTiming,
  TextContent,
  NoteContent,
  MaskSettings,
} from "../document";
import type { Id } from "../ids";
import {
  autoKey,
  isLayerTransformAnimated,
  omitKeys,
  withChannel,
  withoutBoneParents,
  withoutShapeChannels,
} from "../animation";
import { patchDocument } from "./animation";
import {
  activeOrderChannel,
  childrenAt,
  encodeOrder,
  isOrderable,
  renameInLayerOrder,
  withoutLayerOrder,
} from "../layer-order";
import { createGroupLayer } from "../document";
import {
  containsLayer,
  findLayer,
  flattenLayers,
  insertLayer,
  isContainer,
  layerKeyFrame,
  layerPointIds,
  locateLayer,
  mapLayer,
  removeLayer,
  layerLocalBounds,
} from "../layers";

type LayerList = readonly Layer[];

/** Katman ağacını değiştiren komut; kök diziyi önce/sonra olarak yakalar. */
function editLayers(
  doc: KareDocument,
  label: string,
  edit: (layers: LayerList) => LayerList,
): Command {
  const before = doc.layers;
  const after = edit(before);
  const withLayers = (layers: LayerList) => (d: KareDocument) => ({ ...d, layers });
  return { label, apply: withLayers(after), revert: withLayers(before) };
}

/** `parentId` grubunun (kök için `null`) `index` konumuna katman ekler. */
export function addLayer(
  doc: KareDocument,
  layer: Layer,
  parentId: Id | null,
  index: number,
  label = "Add layer",
): Command {
  return editLayers(doc, label, (layers) => insertLayer(layers, parentId, index, layer));
}

/** Katmanı (grupsa içindekilerle birlikte) ve kanallarını siler. */
export function deleteLayer(doc: KareDocument, id: Id): Command {
  const layer = findLayer(doc, id);
  if (!layer) throw new Error(`Layer not found: ${id}`);

  const removed = flattenLayers([layer]).map((entry) => entry.layer);
  const pointIds = removed.flatMap(layerPointIds);
  const boneIds = removed.flatMap((l) => (l.type === "bone" ? l.bones.map((b) => b.id) : []));
  const shapeIds = removed.flatMap((l) => (l.type === "vector" ? l.shapes.map((s) => s.id) : []));
  return patchDocument(doc, "Delete layer", {
    layers: removeLayer(doc.layers, id),
    animation: withoutVisibility(
      withoutLayerOrder(
        withoutBoneParents(
          withoutShapeChannels(
            {
              ...doc.animation,
              layers: omitKeys(
                doc.animation.layers,
                removed.map((l) => l.id),
              ),
              points: omitKeys(doc.animation.points, pointIds),
              switches: omitKeys(
                doc.animation.switches,
                removed.map((l) => l.id),
              ),
              bones: omitKeys(doc.animation.bones, boneIds),
            },
            shapeIds,
          ),
          new Set(boneIds),
        ),
        removed.map((l) => l.id),
      ),
      [...removed.map((l) => l.id), ...boneIds],
    ),
  });
}

/** Katmanın karışım modunu ve efektlerini ayarlar; `normal` ve boş efekt kayıttan silinir. */
export function setLayerLook(
  doc: KareDocument,
  id: Id,
  look: { readonly blend?: BlendMode; readonly effects?: LayerEffects },
  label = "Layer effects",
): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  return editLayers(doc, label, (layers) =>
    mapLayer(layers, id, (l) => {
      const blend = "blend" in look ? look.blend : l.blend;
      const given = "effects" in look ? look.effects : l.effects;
      // Kapatılan (undefined) efektler kayıttan çıkar.
      const effects =
        given &&
        (Object.fromEntries(
          Object.entries(given).filter(([, v]) => v !== undefined),
        ) as LayerEffects);
      const { blend: _b, effects: _e, ...rest } = l;
      void _b;
      void _e;
      const hasEffects = effects && Object.values(effects).some((v) => v !== undefined && v !== 0);
      return {
        ...rest,
        ...(blend && blend !== "normal" ? { blend } : {}),
        ...(hasEffects ? { effects } : {}),
      } as typeof l;
    }),
  );
}

/** Grubun maskesini açar (`mask`) ya da kapatır (`null`). */
export function setGroupMask(doc: KareDocument, id: Id, mask: MaskSettings | null): Command {
  if (findLayer(doc, id)?.type !== "group") throw new Error(`Group not found: ${id}`);
  return editLayers(doc, mask ? "Mask group" : "Remove mask", (layers) =>
    mapLayer(layers, id, (l) => {
      if (l.type !== "group") return l;
      if (mask) return { ...l, mask };
      const { mask: _removed, ...rest } = l;
      void _removed;
      return rest;
    }),
  );
}

/**
 * Yol izlemeyi açar, değiştirir ya da (`null`) kapatır. Yol, başka bir vektör katmanındaki
 * şekil olmalıdır. Kapatınca ilerleme kanalı (`path`) da silinir.
 */
export function setFollowPath(doc: KareDocument, id: Id, follow: FollowPath | null): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  if (follow) {
    const path = findLayer(doc, follow.layerId);
    if (follow.layerId === id || path?.type !== "vector") {
      throw new Error(`Path layer not found: ${follow.layerId}`);
    }
    if (!path.shapes.some((s) => s.id === follow.shapeId)) {
      throw new Error(`Path shape not found: ${follow.shapeId}`);
    }
  }
  const layersCommand = editLayers(doc, follow ? "Follow path" : "Stop following path", (layers) =>
    mapLayer(layers, id, (l) => {
      const { followPath: _removed, ...rest } = l;
      void _removed;
      return (follow ? { ...rest, followPath: follow } : rest) as typeof l;
    }),
  );
  if (follow || !doc.animation.layers[id]?.path) return layersCommand;
  // Kapatılırken ilerleme kanalı da gider (tek undo adımı).
  const withoutPath = layersCommand.apply(doc);
  const animation = withChannel(
    withoutPath.animation,
    { kind: "layer", layerId: id, property: "path" },
    undefined,
  );
  return patchDocument(doc, "Stop following path", {
    layers: withoutPath.layers,
    animation,
  });
}

/**
 * Çizimin ortasındaki pivot (kendiliğinden ortalama): katman vektörse, pivotu elle
 * ayarlanmamışsa ve döndürülmemiş / ölçeklenmemişse (açısı ve ölçeği canlandırılmamışsa).
 * Döndürme ve ölçek yokken pivot görüntüyü değiştirmez; yalnızca dönme ve ölçek merkezidir.
 * Uygun değilse ya da pivot zaten ortadaysa `null`.
 */
export function autoPivot(doc: KareDocument, layer: Layer): LayerTransform | null {
  if (layer.type !== "vector" || layer.customPivot) return null;
  const t = layer.transform;
  if (t.rotation !== 0 || t.scaleX !== 1 || t.scaleY !== 1) return null;
  const turns = (animation: KareDocument["animation"]) => {
    const channels = animation.layers[layer.id];
    return Boolean(channels?.rotation || channels?.scaleX || channels?.scaleY);
  };
  // Aksiyonlar (smart bone) da katmanı döndürebilir ya da ölçekleyebilir.
  if (turns(doc.animation) || doc.actions.some((a) => turns(a.animation))) return null;
  const bounds = layerLocalBounds(layer, doc.symbols);
  if (!bounds) return null;
  const pivotX = bounds.x + bounds.width / 2;
  const pivotY = bounds.y + bounds.height / 2;
  if (Math.abs(pivotX - t.pivotX) < 1e-9 && Math.abs(pivotY - t.pivotY) < 1e-9) return null;
  return { ...t, pivotX, pivotY };
}

/**
 * Komut katmanın şekillerini değiştiriyorsa pivotu da çizimin ortasına alan komut (tek undo
 * adımı). Editör, kullanıcının çizim ve nokta düzenlemelerini bununla çalıştırır; böylece pivot
 * şekil sayfanın neresine çizilirse çizilsin çizimin ortasında kalır.
 */
export function withAutoPivot(doc: KareDocument, command: Command, layerId: Id | null): Command {
  if (layerId === null) return command;
  const before = findLayer(doc, layerId);
  if (before?.type !== "vector") return command;
  const next = command.apply(doc);
  const after = findLayer(next, layerId);
  // Şekiller, metin ya da not değiştiyse pivot çizimin ortasına alınır.
  if (
    after?.type !== "vector" ||
    (after.shapes === before.shapes && after.text === before.text && after.note === before.note)
  ) {
    return command;
  }
  const pivot = autoPivot(next, after);
  if (!pivot) return command;
  const setPivot = (d: KareDocument, x: number, y: number): KareDocument => ({
    ...d,
    layers: mapLayer(d.layers, layerId, (l) => ({
      ...l,
      transform: { ...l.transform, pivotX: x, pivotY: y },
    })),
  });
  const { pivotX, pivotY } = before.transform;
  return {
    label: command.label,
    apply: (d) => setPivot(command.apply(d), pivot.pivotX, pivot.pivotY),
    revert: (d) => setPivot(command.revert(d), pivotX, pivotY),
  };
}

/**
 * Pivotu katmanın çiziminin ortasına taşır; katman yerinde kalır (konum düzeltilir). Konumu,
 * açısı ya da ölçeği canlandırılmış katmanda (her karede başka düzeltme gerekirdi) hata.
 */
export function centerLayerPivot(doc: KareDocument, layerId: Id): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Layer not found: ${layerId}`);
  if (isLayerTransformAnimated(doc, layerId)) {
    throw new Error("Can't move the pivot of an animated layer");
  }
  const bounds = layerLocalBounds(layer, doc.symbols);
  if (!bounds) return patchDocument(doc, "Center pivot", {});
  const t = layer.transform;
  const pivot = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  // Eski pivot ile yeni pivot arasındaki fark (I − RS) kadar konuma eklenir: görüntü aynı kalır.
  const diff = { x: t.pivotX - pivot.x, y: t.pivotY - pivot.y };
  const r = (t.rotation * Math.PI) / 180;
  const rs = {
    x: Math.cos(r) * t.scaleX * diff.x - Math.sin(r) * t.scaleY * diff.y,
    y: Math.sin(r) * t.scaleX * diff.x + Math.cos(r) * t.scaleY * diff.y,
  };
  const transform = {
    ...t,
    pivotX: pivot.x,
    pivotY: pivot.y,
    x: t.x + diff.x - rs.x,
    y: t.y + diff.y - rs.y,
  };
  return editLayers(doc, "Center pivot", (layers) =>
    mapLayer(layers, layerId, (l) => {
      // Elle ayar işareti kalkar: pivot yeniden çizimi izler.
      const { customPivot: _custom, ...rest } = l;
      void _custom;
      return { ...rest, transform } as typeof l;
    }),
  );
}

/** Not katmanının yazısını, yerini ya da görünüşünü değiştirir (anahtar oluşturmaz). */
export function setLayerNote(
  doc: KareDocument,
  id: Id,
  patch: Partial<NoteContent>,
  label = "Edit note",
): Command {
  const layer = findLayer(doc, id);
  if (layer?.type !== "vector" || !layer.note) throw new Error(`Note layer not found: ${id}`);
  if (patch.width !== undefined && !(patch.width > 0)) {
    throw new Error(`Invalid note width: ${patch.width}`);
  }
  if (patch.size !== undefined && !(patch.size > 0)) {
    throw new Error(`Invalid note size: ${patch.size}`);
  }
  return editLayers(doc, label, (layers) =>
    mapLayer(layers, id, (l) =>
      l.type === "vector" && l.note ? { ...l, note: { ...l.note, ...patch } } : l,
    ),
  );
}

/** Metin katmanının içeriğini ya da görünüşünü değiştirir. */
export function setLayerText(
  doc: KareDocument,
  id: Id,
  patch: Partial<TextContent>,
  label = "Edit text",
): Command {
  const layer = findLayer(doc, id);
  if (layer?.type !== "vector" || !layer.text) throw new Error(`Text layer not found: ${id}`);
  return editLayers(doc, label, (layers) =>
    mapLayer(layers, id, (l) =>
      l.type === "vector" && l.text ? { ...l, text: { ...l.text, ...patch } } : l,
    ),
  );
}

/** Katman zamanını ayarlar; `null` (ya da kaydırmasız normal hız) kaldırır. */
export function setLayerTiming(doc: KareDocument, id: Id, timing: LayerTiming | null): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  const keep = timing !== null && (timing.offset !== 0 || timing.speed !== 1);
  if (timing && !(timing.speed > 0)) throw new Error("Layer speed must be positive");
  return editLayers(doc, "Layer time", (layers) =>
    mapLayer(layers, id, (l) => {
      const { timing: _removed, ...rest } = l;
      void _removed;
      return (keep ? { ...rest, timing } : rest) as typeof l;
    }),
  );
}

/** Katmanı taslak (yalnızca editörde görünen) yapar ya da normal katmana çevirir. */
export function setLayerGuide(doc: KareDocument, id: Id, guide: boolean): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  return editLayers(doc, guide ? "Make guide layer" : "Make normal layer", (layers) =>
    mapLayer(layers, id, (l) => {
      const { guide: _removed, ...rest } = l;
      void _removed;
      return (guide ? { ...rest, guide: true } : rest) as typeof l;
    }),
  );
}

/** Katmanın derinliğini (parallax) ayarlar; `null` ya da 1 kaldırır (kamerayla tam). */
export function setLayerParallax(doc: KareDocument, id: Id, parallax: number | null): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  if (parallax !== null && !Number.isFinite(parallax)) throw new Error("Invalid parallax");
  const keep = parallax !== null && parallax !== 1;
  return editLayers(doc, "Layer depth", (layers) =>
    mapLayer(layers, id, (l) => {
      const { parallax: _removed, ...rest } = l;
      void _removed;
      return (keep ? { ...rest, parallax } : rest) as typeof l;
    }),
  );
}

/** Vektör katmanını patch katmanı yapar ya da normale döndürür. */
export function setPatchLayer(doc: KareDocument, id: Id, patch: boolean): Command {
  if (findLayer(doc, id)?.type !== "vector") throw new Error(`Vector layer not found: ${id}`);
  return editLayers(doc, patch ? "Make patch layer" : "Make normal layer", (layers) =>
    mapLayer(layers, id, (l) => {
      if (l.type !== "vector") return l;
      if (patch) return { ...l, patch: true };
      const { patch: _removed, ...rest } = l;
      void _removed;
      return rest;
    }),
  );
}

export type LayerPatch = Partial<
  Pick<LayerBase, "name" | "visible" | "locked" | "opacity" | "transform" | "customPivot">
>;

export function updateLayer(
  doc: KareDocument,
  id: Id,
  patch: LayerPatch,
  label = "Edit layer",
): Command {
  if (!findLayer(doc, id)) throw new Error(`Layer not found: ${id}`);
  return editLayers(doc, label, (layers) => mapLayer(layers, id, (l) => ({ ...l, ...patch })));
}

/**
 * Bırakma konumu, katman panelindeki görünüme göre: `above` hedefin üstüne (çizim sırasında
 * hemen sonrasına), `below` altına, `into` hedef grubun en üstüne.
 */
export type DropPosition = "above" | "below" | "into";

export function canMoveLayer(
  doc: KareDocument,
  id: Id,
  targetId: Id,
  position: DropPosition,
): boolean {
  const layer = findLayer(doc, id);
  const target = findLayer(doc, targetId);
  if (!layer || !target || containsLayer(layer, targetId)) return false;
  return position !== "into" || isContainer(target);
}

export function moveLayer(
  doc: KareDocument,
  id: Id,
  targetId: Id,
  position: DropPosition,
): Command {
  const layer = findLayer(doc, id);
  if (!layer || !canMoveLayer(doc, id, targetId, position)) {
    throw new Error(`Cannot move layer: ${id} → ${targetId}`);
  }
  return editLayers(doc, "Move layer", (layers) => {
    const without = removeLayer(layers, id);
    if (position === "into") {
      const target = locateLayer(without, targetId)?.layer;
      const end = target && isContainer(target) ? target.children.length : 0;
      return insertLayer(without, targetId, end, layer);
    }
    const target = locateLayer(without, targetId);
    if (!target) return layers;
    const index = target.index + (position === "above" ? 1 : 0);
    return insertLayer(without, target.parent?.id ?? null, index, layer);
  });
}

/**
 * Canlandırılmış çizim sırasını açar/kapar (v2.12; grup, kemik ve warp katmanı). Kapatınca
 * anahtarlar silinmez, yalnızca uygulanmaz; yeniden açınca geri gelir.
 */
export function setAnimatedOrder(doc: KareDocument, id: Id, on: boolean): Command {
  const layer = findLayer(doc, id);
  if (!layer || !isOrderable(layer)) throw new Error(`Not a group, bone or warp layer: ${id}`);
  return editLayers(doc, on ? "Animate layer order" : "Stop animating layer order", (layers) =>
    mapLayer(layers, id, (l) => {
      if (!isOrderable(l)) return l;
      if (on) return { ...l, animatedOrder: true };
      const { animatedOrder: _off, ...rest } = l;
      void _off;
      return rest;
    }),
  );
}

/**
 * Katmanı taşır (v2.12). Kaynak ve hedef aynı kabın içindeyse ve kabın çizim sırası
 * canlandırılıyorsa, ağaç değişmez: `frame` karesine (kabın zamanına çevrilerek) sıra anahtarı yazılır
 * (kanal yokken 0. karede taşımak asıl sırayı değiştirir, Moho gibi). Diğer durumlarda
 * `moveLayer`. Aksiyon düzenlerken çağıran `frame` yerine `null` verir: asıl sıra değişir.
 */
export function moveLayerAt(
  doc: KareDocument,
  id: Id,
  targetId: Id,
  position: DropPosition,
  frame: number | null,
): Command {
  const source = locateLayer(doc.layers, id);
  const target = locateLayer(doc.layers, targetId);
  const parent = source?.parent;
  if (
    frame === null ||
    position === "into" ||
    !source ||
    !target ||
    !parent ||
    target.parent?.id !== parent.id ||
    !isOrderable(parent) ||
    parent.animatedOrder !== true
  ) {
    return moveLayer(doc, id, targetId, position);
  }
  const local = layerKeyFrame(doc, parent.id, frame);
  const current = childrenAt(parent, doc.animation, local).map((c) => c.id);
  const without = current.filter((c) => c !== id);
  const at = without.indexOf(targetId);
  if (at === -1) return moveLayer(doc, id, targetId, position);
  const next = [...without];
  next.splice(position === "above" ? at + 1 : at, 0, id);
  const base = encodeOrder(parent.children.map((c) => c.id));
  const channel = autoKey(
    activeOrderChannel(parent, doc.animation),
    base,
    local,
    encodeOrder(next),
  );
  if (!channel) return moveLayer(doc, id, targetId, position);
  return patchDocument(doc, "Change layer order", {
    animation: withChannel(doc.animation, { kind: "order", layerId: parent.id }, channel),
  });
}

/**
 * Katmanı `frame` karesindeki çizim sırasında bir üste (`1`) ya da alta (`-1`) alır; zaten
 * en üstte/altta ise `null`. Sıra canlandırılıyorsa anahtar yazar (bkz. `moveLayerAt`).
 */
export function stepLayer(
  doc: KareDocument,
  id: Id,
  delta: 1 | -1,
  frame: number | null,
): Command | null {
  const location = locateLayer(doc.layers, id);
  if (!location) return null;
  const parent = location.parent;
  const siblings =
    parent === null
      ? doc.layers
      : frame === null
        ? parent.children
        : childrenAt(parent, doc.animation, layerKeyFrame(doc, parent.id, frame));
  const index = siblings.findIndex((l) => l.id === id);
  const neighbor = siblings[index + delta];
  if (index === -1 || !neighbor) return null;
  return moveLayerAt(doc, id, neighbor.id, delta === 1 ? "above" : "below", frame);
}

/**
 * Katman gruplanabilir mi (v2.16)? Switch katmanının alt katmanları gruplanamaz: switch'in
 * anahtarları ve kostümleri doğrudan alt katmanları gösterir.
 */
export function canGroupLayer(doc: KareDocument, id: Id): boolean {
  const location = locateLayer(doc.layers, id);
  return location !== null && location.parent?.type !== "switch";
}

/**
 * Katmanı yerinde yeni bir grubun içine alır (v2.16, Layer → Group Layer).
 */
export function groupLayer(
  doc: KareDocument,
  id: Id,
  name: string,
): { command: Command; layerId: Id } {
  return wrapLayer(doc, id, createGroupLayer(name), "Group layer");
}

/**
 * Katmanı yerinde boş bir kabın (grup, kemik, switch) içine alır. Kap katmanın yerini alır:
 * çizim sırası anahtarlarında ve katmanı gösteren layer comp'larda da. Kabın dönüşümü birim
 * etkilidir (yalnızca pivotu olabilir); katman ekranda yerinden oynamaz.
 */
export function wrapLayer(
  doc: KareDocument,
  id: Id,
  container: ContainerLayer,
  label: string,
): { command: Command; layerId: Id } {
  const location = locateLayer(doc.layers, id);
  if (!location || !canGroupLayer(doc, id)) throw new Error(`Cannot wrap layer: ${id}`);
  const group = { ...container, children: [location.layer] };
  const replace = (list: LayerList) => list.map((l) => (l.id === id ? group : l));
  const parent = location.parent;
  const layers =
    parent === null
      ? replace(doc.layers)
      : mapLayer(doc.layers, parent.id, (p) =>
          isContainer(p) ? { ...p, children: replace(p.children) } : p,
        );
  const renamed = renameInLayerOrder(doc.animation, id, group.id);
  const comps = doc.comps?.some((c) => c.layers.includes(id))
    ? doc.comps.map((c) => (c.layers.includes(id) ? { ...c, layers: [...c.layers, group.id] } : c))
    : undefined;
  return {
    command: patchDocument(doc, label, {
      layers,
      ...(renamed === doc.animation ? {} : { animation: renamed }),
      ...(comps ? { comps } : {}),
    }),
    layerId: group.id,
  };
}

/** Grup çözülünce görüntü değişir mi? Değişirse nedeni (arayüzde gösterilir), yoksa `null`. */
export function ungroupIssue(doc: KareDocument, id: Id): string | null {
  const location = locateLayer(doc.layers, id);
  const group = location?.layer;
  if (group?.type !== "group") return "Only a group can be ungrouped.";
  if (location?.parent?.type === "switch") return "A drawing of a switch layer can't be ungrouped.";
  const { animation } = doc;
  if (animation.layers[id] || animation.visibility?.[id] || animation.layerOrder?.[id]) {
    return "This group is animated. Delete its keys first, or its layers would lose the movement.";
  }
  const identity = ["x", "y", "rotation"].every((p) => Math.abs(group.transform[p as "x"]) < 1e-9);
  if (!identity || group.transform.scaleX !== 1 || group.transform.scaleY !== 1) {
    return "This group was moved, turned or scaled. Reset its place first (Transform Layer).";
  }
  if (
    group.mask ||
    group.effects ||
    (group.blend && group.blend !== "normal") ||
    group.timing ||
    group.followPath ||
    group.parallax !== undefined ||
    (group.skins?.length ?? 0) > 0 ||
    !group.visible ||
    group.guide
  ) {
    return "This group has settings of its own (mask, effects, time, skins…) that its layers would lose.";
  }
  return null;
}

/** Grubu kaldırır; katmanları yerinde, aynı sırada kalır. `ungroupIssue` boş olmalı. */
export function ungroupLayer(doc: KareDocument, id: Id): { command: Command; layerIds: Id[] } {
  const location = locateLayer(doc.layers, id);
  const issue = ungroupIssue(doc, id);
  if (location?.layer.type !== "group" || issue) throw new Error(issue ?? "Not a group");
  const { children, opacity } = location.layer;
  const inner = opacity === 1 ? children : children.map((l) => fade(doc, l, opacity));
  const replace = (list: LayerList) => list.flatMap((l) => (l.id === id ? inner : [l]));
  const layers = location.parent
    ? mapLayer(doc.layers, location.parent.id, (p) =>
        isContainer(p) ? { ...p, children: replace(p.children) } : p,
      )
    : replace(doc.layers);
  return {
    command: patchDocument(doc, "Ungroup layer", { layers }),
    layerIds: children.map((l) => l.id),
  };
}

/** Grubun saydamlığı alt katmanlarına geçer (anahtarlı saydamlık kendi değerinde kalır). */
function fade(doc: KareDocument, layer: Layer, opacity: number): Layer {
  return doc.animation.layers[layer.id]?.opacity
    ? layer
    : { ...layer, opacity: layer.opacity * opacity };
}

/**
 * Yalnızca bu katmanı (ve içindekileri) gösterir: yolundaki her düzeyde kardeşleri gizlenir.
 * Switch'in çizimlerine dokunulmaz; onlardan zaten biri görünür.
 */
export function showOnlyLayer(doc: KareDocument, id: Id): Command {
  const location = locateLayer(doc.layers, id);
  if (!location) throw new Error(`Layer not found: ${id}`);
  const path = new Set([id, ...location.ancestors.map((a) => a.id)]);
  const walk = (layers: LayerList, hide: boolean): LayerList =>
    layers.map((l) => {
      if (!path.has(l.id)) return hide && l.visible ? { ...l, visible: false } : l;
      const shown = l.visible ? l : { ...l, visible: true };
      return l.id !== id && isContainer(shown)
        ? { ...shown, children: walk(shown.children, shown.type !== "switch") }
        : shown;
    });
  return editLayers(doc, "Show only this layer", (layers) => walk(layers, true));
}

/** Bütün katmanların göz düğmesini açar. */
export function showAllLayers(doc: KareDocument): Command {
  const walk = (layers: LayerList): LayerList =>
    layers.map((l) => {
      const shown = l.visible ? l : { ...l, visible: true };
      return isContainer(shown) ? { ...shown, children: walk(shown.children) } : shown;
    });
  return editLayers(doc, "Show all layers", walk);
}
