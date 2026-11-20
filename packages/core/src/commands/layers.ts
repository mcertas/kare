import type { Command } from "../command";
import type {
  LayerTransform,
  BlendMode,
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
  isLayerTransformAnimated,
  omitKeys,
  withChannel,
  withoutBoneParents,
  withoutShapeChannels,
} from "../animation";
import { patchDocument } from "./animation";
import {
  containsLayer,
  findLayer,
  flattenLayers,
  insertLayer,
  isContainer,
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
    animation: withoutBoneParents(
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
