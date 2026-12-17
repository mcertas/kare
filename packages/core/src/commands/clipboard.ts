import type { Vec2 } from "@kare/geometry";
import { remapOrderChannel } from "../layer-order";
import { remapSkins } from "./skins";
import { omitKeys, withoutShapeChannels } from "../animation";
import type { Command } from "../command";
import type {
  AnimatableLayerProperty,
  Animation,
  Channel,
  KareDocument,
  Layer,
  Shape,
  ShapeStyle,
  StyleChannels,
  VisibilityValue,
} from "../document";
import { createId, type Id } from "../ids";
import { findLayer, flattenLayers, insertLayer, layerPointIds, mapLayer } from "../layers";
import { rigOf } from "./bones";
import { patchDocument } from "./animation";

// Kopyala/yapıştır. Pano, dokümandan bağımsız düz veridir; yapıştırırken her nesne yeni
// kimlik alır ve kanallar (animasyon) yeni kimliklere taşınır.

type LayerChannels = Animation["layers"][string];
type BoneChannels = Animation["bones"][string];

export interface ShapesClip {
  readonly kind: "shapes";
  readonly shapes: readonly Shape[];
  readonly pointChannels: Readonly<Record<Id, Channel<Vec2>>>;
  /** Şekillerin stil kanalları (v1.3). */
  readonly styleChannels?: Readonly<Record<Id, StyleChannels>>;
  /**
   * Katman bir iskeletin içindeyse noktaların kemik bağları ve ağırlıkları (v2.7); aynı
   * iskeletin içindeki bir katmana yapıştırılınca kopyanın noktalarına da uygulanır.
   */
  readonly rigBindings?: Pick<RigBindings, "rigId" | "pointBindings" | "pointWeights">;
}

export interface LayerClip {
  readonly kind: "layer";
  readonly layer: Layer;
  readonly layerChannels: Readonly<Record<Id, LayerChannels>>;
  readonly pointChannels: Readonly<Record<Id, Channel<Vec2>>>;
  readonly boneChannels: Readonly<Record<Id, BoneChannels>>;
  readonly switchChannels: Readonly<Record<Id, Channel<Id>>>;
  readonly styleChannels?: Readonly<Record<Id, StyleChannels>>;
  /** Canlandırılmış kemik ebeveynleri (v1.7). */
  readonly parentChannels?: Readonly<Record<Id, Channel<string>>>;
  /** Kapların çizim sırası kanalları (v2.12). */
  readonly orderChannels?: Readonly<Record<Id, Channel<string>>>;
  /** Katmanların ve kemiklerin görünürlük kanalları (v2.23). */
  readonly visibilityChannels?: Readonly<Record<Id, Channel<VisibilityValue>>>;
  /**
   * Katmanın içinde bulunduğu iskeletteki bağları (katı, nokta, esnek, ağırlık). Bağlar
   * kemik katmanında tutulur; aynı iskeletin içine yapıştırılınca kopyaya da uygulanır.
   */
  readonly rigBindings?: RigBindings;
}

/** Bir iskeletin, kopyalanan katmanlara ve noktalarına ait bağları. */
export interface RigBindings {
  readonly rigId: Id;
  readonly layerBindings: Readonly<Record<Id, Id>>;
  readonly pointBindings: Readonly<Record<Id, Id>>;
  readonly flexiBindings: Readonly<Record<Id, readonly Id[] | null>>;
  readonly pointWeights: Readonly<Record<Id, Readonly<Record<Id, number>>>>;
}

export type Clip = ShapesClip | LayerClip;

function pointIdsOf(shapes: readonly Shape[]): Id[] {
  return shapes.flatMap((s) => s.contours.flatMap((c) => c.points.map((p) => p.id)));
}

function pickChannels<T>(record: Readonly<Record<Id, T>>, ids: readonly Id[]): Record<Id, T> {
  return Object.fromEntries(ids.flatMap((id) => (record[id] ? [[id, record[id]]] : [])));
}

/** Etkin katmandaki şekilleri (dizideki sırayla) ve noktalarının kanallarını kopyalar. */
export function copyShapes(doc: KareDocument, layerId: Id, shapeIds: ReadonlySet<Id>): ShapesClip {
  const layer = findLayer(doc, layerId);
  const shapes = layer?.type === "vector" ? layer.shapes.filter((s) => shapeIds.has(s.id)) : [];
  const pointIds = pointIdsOf(shapes);
  const rig = rigOf(doc, layerId);
  return {
    kind: "shapes",
    shapes,
    ...(rig
      ? {
          rigBindings: {
            rigId: rig.id,
            pointBindings: pickChannels(rig.pointBindings ?? {}, pointIds),
            pointWeights: pickChannels(rig.pointWeights ?? {}, pointIds),
          },
        }
      : {}),
    pointChannels: pickChannels(doc.animation.points, pointIds),
    styleChannels: pickChannels(
      doc.animation.shapes ?? {},
      shapes.map((s) => s.id),
    ),
  };
}

/** Katmanı (grupsa alt katmanlarıyla) ve tüm kanallarını kopyalar. */
export function copyLayer(doc: KareDocument, layerId: Id): LayerClip | null {
  const layer = findLayer(doc, layerId);
  if (!layer) return null;
  const subtree = flattenLayers([layer]).map((entry) => entry.layer);
  const pointIds = subtree.flatMap(layerPointIds);
  const boneIds = subtree.flatMap((l) => (l.type === "bone" ? l.bones.map((b) => b.id) : []));
  const rig = rigOf(doc, layerId);
  const layerIds = subtree.map((l) => l.id);
  const rigBindings: RigBindings | undefined = rig
    ? {
        rigId: rig.id,
        layerBindings: pickChannels(rig.layerBindings ?? {}, layerIds),
        pointBindings: pickChannels(rig.pointBindings ?? {}, pointIds),
        flexiBindings: pickChannels(rig.flexiBindings ?? {}, layerIds),
        pointWeights: pickChannels(rig.pointWeights ?? {}, pointIds),
      }
    : undefined;
  return {
    kind: "layer",
    layer,
    ...(rigBindings ? { rigBindings } : {}),
    layerChannels: pickChannels(
      doc.animation.layers,
      subtree.map((l) => l.id),
    ),
    pointChannels: pickChannels(doc.animation.points, pointIds),
    styleChannels: pickChannels(
      doc.animation.shapes ?? {},
      subtree.flatMap((l) => (l.type === "vector" ? l.shapes.map((s) => s.id) : [])),
    ),
    boneChannels: pickChannels(doc.animation.bones, boneIds),
    parentChannels: pickChannels(doc.animation.boneParents ?? {}, boneIds),
    switchChannels: pickChannels(
      doc.animation.switches,
      subtree.map((l) => l.id),
    ),
    orderChannels: pickChannels(doc.animation.layerOrder ?? {}, layerIds),
    visibilityChannels: pickChannels(doc.animation.visibility ?? {}, [...layerIds, ...boneIds]),
  };
}

const offsetVec = (v: Vec2, d: Vec2): Vec2 => ({ x: v.x + d.x, y: v.y + d.y });

function newShapeId(old: Id, shapeMap?: Map<Id, Id>): Id {
  const id = createId("shp");
  shapeMap?.set(old, id);
  return id;
}

/** Stil kanallarını yeni şekil kimliklerine taşır. */
function remapStyleChannels(
  channels: Readonly<Record<Id, StyleChannels>> | undefined,
  shapeMap: ReadonlyMap<Id, Id>,
): Record<Id, StyleChannels> {
  return Object.fromEntries(
    Object.entries(channels ?? {}).flatMap(([old, value]) => {
      const id = shapeMap.get(old);
      return id ? [[id, value]] : [];
    }),
  );
}

/** Yapıştırılan şekillerin stil kanallarını animasyona ekler. */
function withStyleChannels(animation: Animation, added: Record<Id, StyleChannels>): Animation {
  return Object.keys(added).length === 0
    ? animation
    : { ...animation, shapes: { ...animation.shapes, ...added } };
}

/** Gradyan ve doku dolgusu şekille birlikte kaysın (koordinatları katman koordinatında). */
function offsetFills(style: ShapeStyle, offset: Vec2): ShapeStyle {
  if (offset.x === 0 && offset.y === 0) return style;
  const { fillGradient: g, fillTexture: t } = style;
  return {
    ...style,
    ...(g
      ? { fillGradient: { ...g, from: offsetVec(g.from, offset), to: offsetVec(g.to, offset) } }
      : {}),
    ...(t ? { fillTexture: { ...t, x: (t.x ?? 0) + offset.x, y: (t.y ?? 0) + offset.y } } : {}),
  };
}

/** Şekillere yeni kimlik verir ve kaydırır; eski → yeni nokta kimliklerini `pointMap`'e yazar. */
function cloneShapes(
  shapes: readonly Shape[],
  offset: Vec2,
  pointMap: Map<Id, Id>,
  shapeMap?: Map<Id, Id>,
): Shape[] {
  return shapes.map((shape) => ({
    ...shape,
    style: offsetFills(shape.style, offset),
    id: newShapeId(shape.id, shapeMap),
    contours: shape.contours.map((contour) => {
      const points = contour.points.map((p) => {
        const id = createId("pt");
        pointMap.set(p.id, id);
        return { ...p, id, ...offsetVec(p, offset) };
      });
      // Gizli kenarlar nokta kimlikleriyle tutulur; yeni kimliklere taşı.
      const hiddenEdges = contour.hiddenEdges?.flatMap((id) => pointMap.get(id) ?? []);
      return {
        ...contour,
        id: createId("ctr"),
        points,
        ...(hiddenEdges ? { hiddenEdges } : {}),
      };
    }),
  }));
}

function remapPointChannels(
  channels: Readonly<Record<Id, Channel<Vec2>>>,
  pointMap: ReadonlyMap<Id, Id>,
  offset: Vec2,
): Record<Id, Channel<Vec2>> {
  const out: Record<Id, Channel<Vec2>> = {};
  for (const [oldId, channel] of Object.entries(channels)) {
    const newId = pointMap.get(oldId);
    if (!newId) continue;
    out[newId] = {
      keys: channel.keys.map((k) => ({ ...k, value: offsetVec(k.value, offset) })),
    };
  }
  return out;
}

/**
 * Şekilleri `layerId` vektör katmanına yapıştırır (en üste). `offset` katman biriminde kaydırma;
 * aynı yere yapıştırınca üst üste binmesin diye kullanılır. Yapıştırılan noktaların yeni
 * kimliklerini de döndürür (seçmek için).
 */
export function pasteShapes(
  doc: KareDocument,
  layerId: Id,
  clip: ShapesClip,
  offset: Vec2 = { x: 0, y: 0 },
): { command: Command; pointIds: Id[] } {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  const pointMap = new Map<Id, Id>();
  const shapeMap = new Map<Id, Id>();
  const shapes = cloneShapes(clip.shapes, offset, pointMap, shapeMap);
  const withShapes = mapLayer(doc.layers, layerId, (l) =>
    l.type === "vector" ? { ...l, shapes: [...l.shapes, ...shapes] } : l,
  );
  // Aynı iskeletin içine yapıştırılan noktalar, asıllarının kemik bağlarını alır (v2.7).
  const binds = clip.rigBindings;
  const rig = binds && rigOf(doc, layerId);
  const layers =
    binds && rig?.id === binds.rigId
      ? mapLayer(withShapes, rig.id, (l) => {
          if (l.type !== "bone") return l;
          const bones = new Set(l.bones.map((b) => b.id));
          const pointBindings = Object.fromEntries(
            Object.entries(binds.pointBindings).flatMap(([old, boneId]) => {
              const id = pointMap.get(old);
              return id && bones.has(boneId) ? [[id, boneId] as const] : [];
            }),
          );
          const pointWeights = Object.fromEntries(
            Object.entries(binds.pointWeights).flatMap(([old, weights]) => {
              const id = pointMap.get(old);
              const kept = Object.entries(weights).filter(([b]) => bones.has(b));
              return id && kept.length > 0 ? [[id, Object.fromEntries(kept)] as const] : [];
            }),
          );
          return {
            ...l,
            ...(Object.keys(pointBindings).length > 0
              ? { pointBindings: { ...l.pointBindings, ...pointBindings } }
              : {}),
            ...(Object.keys(pointWeights).length > 0
              ? { pointWeights: { ...l.pointWeights, ...pointWeights } }
              : {}),
          };
        })
      : withShapes;
  const points = {
    ...doc.animation.points,
    ...remapPointChannels(clip.pointChannels, pointMap, offset),
  };
  return {
    command: patchDocument(doc, "Paste shapes", {
      layers,
      animation: withStyleChannels(
        { ...doc.animation, points },
        remapStyleChannels(clip.styleChannels, shapeMap),
      ),
    }),
    pointIds: [...pointMap.values()],
  };
}

/** Katmanı ve altını yeni kimliklerle kopyalar; eski → yeni kimlikleri haritalara yazar. */
function cloneLayer(
  layer: Layer,
  layerMap: Map<Id, Id>,
  pointMap: Map<Id, Id>,
  boneMap: Map<Id, Id>,
  rename: boolean,
  shapeMap: Map<Id, Id>,
): Layer {
  const cloneChildren = (children: readonly Layer[]) =>
    children.map((child) => cloneLayer(child, layerMap, pointMap, boneMap, false, shapeMap));
  const id = createId("lyr");
  layerMap.set(layer.id, id);
  const name = rename ? `${layer.name} copy` : layer.name;
  switch (layer.type) {
    case "vector":
      return {
        ...layer,
        id,
        name,
        shapes: cloneShapes(layer.shapes, { x: 0, y: 0 }, pointMap, shapeMap),
      };
    case "group": {
      const children = cloneChildren(layer.children);
      // Kostümler (v2.12) yeni switch ve alt katman kimliklerini gösterir.
      return {
        ...layer,
        id,
        name,
        children,
        ...(layer.skins ? { skins: remapSkins(layer.skins, layerMap) } : {}),
      };
    }
    case "bone": {
      for (const bone of layer.bones) boneMap.set(bone.id, createId("bone"));
      const bones = layer.bones.map((bone) => {
        const { follow, target, transform } = bone.constraints ?? {};
        const remapped = <T extends { readonly boneId: Id }>(ref: T): T => ({
          ...ref,
          boneId: boneMap.get(ref.boneId) ?? ref.boneId,
        });
        return {
          ...bone,
          id: boneMap.get(bone.id) ?? bone.id,
          parentId: bone.parentId === null ? null : (boneMap.get(bone.parentId) ?? null),
          ...(bone.constraints
            ? {
                constraints: {
                  ...bone.constraints,
                  ...(follow ? { follow: remapped(follow) } : {}),
                  ...(target ? { target: remapped(target) } : {}),
                  ...(transform ? { transform: remapped(transform) } : {}),
                },
              }
            : {}),
        };
      });
      // Alt katmanlar önce kopyalanır ki bağlamalar yeni kimliklere taşınabilsin.
      const children = cloneChildren(layer.children);
      const remap = (bindings: Readonly<Record<Id, Id>> | undefined, ids: ReadonlyMap<Id, Id>) =>
        Object.fromEntries(
          Object.entries(bindings ?? {}).flatMap(([target, boneId]) => {
            const newTarget = ids.get(target);
            const newBone = boneMap.get(boneId);
            return newTarget && newBone ? [[newTarget, newBone]] : [];
          }),
        );
      const remapBones = (ids: readonly Id[]) => ids.flatMap((b) => boneMap.get(b) ?? []);
      const flexiBindings = Object.fromEntries(
        Object.entries(layer.flexiBindings ?? {}).flatMap(([target, ids]) => {
          const newTarget = layerMap.get(target);
          return newTarget ? [[newTarget, ids && remapBones(ids)]] : [];
        }),
      );
      const pointWeights = Object.fromEntries(
        Object.entries(layer.pointWeights ?? {}).flatMap(([target, weights]) => {
          const newTarget = pointMap.get(target);
          if (!newTarget) return [];
          const remapped = Object.entries(weights).flatMap(([b, w]) => {
            const newBone = boneMap.get(b);
            return newBone ? [[newBone, w] as const] : [];
          });
          return [[newTarget, Object.fromEntries(remapped)]];
        }),
      );
      // Yol kısıtının (v2.15) yolu kopyalanan alt katmanlardaysa yeni kimliklere taşınır.
      const pathed = bones.map((bone) => {
        const path = bone.constraints?.path;
        const layerId = path && layerMap.get(path.layerId);
        const shapeId = path && shapeMap.get(path.shapeId);
        if (!path || !bone.constraints || !layerId || !shapeId) return bone;
        return {
          ...bone,
          constraints: { ...bone.constraints, path: { ...path, layerId, shapeId } },
        };
      });
      return {
        ...layer,
        id,
        name,
        bones: pathed,
        children,
        ...(layer.skins ? { skins: remapSkins(layer.skins, layerMap) } : {}),
        layerBindings: remap(layer.layerBindings, layerMap),
        pointBindings: remap(layer.pointBindings, pointMap),
        flexiBindings,
        pointWeights,
        // Kayıtlı pozlar yeni kemik kimliklerine taşınır.
        ...(layer.poses
          ? {
              poses: layer.poses.map((pose) => ({
                ...pose,
                id: createId("pose"),
                bones: Object.fromEntries(
                  Object.entries(pose.bones).flatMap(([b, v]) => {
                    const newBone = boneMap.get(b);
                    return newBone ? [[newBone, v]] : [];
                  }),
                ),
              })),
            }
          : {}),
      };
    }
    // Çizim kimlikleri katmanın içinde kalır (kanal değerleri onlardır); aynen kopyalanır.
    case "raster":
      return { ...layer, id, name };
    // Kopya aynı sembolün yeni bir örneğidir (bağlı kalır).
    case "symbol":
      return { ...layer, id, name };
    case "warp": {
      const renew = <P extends { readonly id: Id }>(p: P): P => {
        const newId = createId("pt");
        pointMap.set(p.id, newId);
        return { ...p, id: newId };
      };
      const points = layer.mesh.points.map(renew);
      const { net } = layer.mesh;
      const copied = net && {
        points: net.points.map(renew),
        edges: net.edges.map(([a, b]) => [pointMap.get(a) ?? a, pointMap.get(b) ?? b] as const),
      };
      const children = cloneChildren(layer.children);
      const mesh = { ...layer.mesh, points, ...(copied ? { net: copied } : {}) };
      return { ...layer, id, name, children, mesh };
    }
    case "switch": {
      const children = cloneChildren(layer.children);
      const current = layer.current === null ? null : (layerMap.get(layer.current) ?? null);
      // Sürücü kemik de kopyalandıysa (üstteki kemik katmanıyla) yenisine bağlanır.
      const driver = layer.driver && {
        ...layer.driver,
        boneId: boneMap.get(layer.driver.boneId) ?? layer.driver.boneId,
      };
      return { ...layer, id, name, children, current, ...(driver ? { driver } : {}) };
    }
    case "image":
    case "particles":
      return { ...layer, id, name };
  }
}

/** Kopyalanan katmanı `parentId` grubunun (kök için `null`) `index` konumuna yapıştırır. */
export function pasteLayer(
  doc: KareDocument,
  clip: LayerClip,
  parentId: Id | null,
  index: number,
  /** `false`: ad olduğu gibi kalır (kütüphaneden ekleme); `true`: sonuna " copy" eklenir. */
  rename = true,
): { command: Command; layerId: Id; maps: PasteMaps } {
  const layerMap = new Map<Id, Id>();
  const pointMap = new Map<Id, Id>();
  const boneMap = new Map<Id, Id>();
  const shapeMap = new Map<Id, Id>();
  const layer = cloneLayer(clip.layer, layerMap, pointMap, boneMap, rename, shapeMap);
  const boneChannels: Record<Id, BoneChannels> = {};
  for (const [oldId, channels] of Object.entries(clip.boneChannels)) {
    const newId = boneMap.get(oldId);
    if (newId) boneChannels[newId] = channels;
  }

  const layerChannels: Record<Id, LayerChannels> = {};
  for (const [oldId, channels] of Object.entries(clip.layerChannels)) {
    const newId = layerMap.get(oldId);
    if (newId)
      layerChannels[newId] = channels as Partial<Record<AnimatableLayerProperty, Channel<number>>>;
  }
  // Diğer kanal grupları (ör. stil) korunur; yapıştırılanlar üstüne eklenir.
  const merged: Animation = {
    ...doc.animation,
    layers: { ...doc.animation.layers, ...layerChannels },
    points: {
      ...doc.animation.points,
      ...remapPointChannels(clip.pointChannels, pointMap, { x: 0, y: 0 }),
    },
    // Switch kanalının değerleri alt katman kimlikleridir; onlar da yeni kimliklere taşınır.
    switches: {
      ...doc.animation.switches,
      ...Object.fromEntries(
        Object.entries(clip.switchChannels).flatMap(([oldId, channel]) => {
          const newId = layerMap.get(oldId);
          if (!newId) return [];
          const keys = channel.keys.map((k) => ({ ...k, value: layerMap.get(k.value) ?? k.value }));
          return [[newId, { keys }]];
        }),
      ),
    },
    bones: { ...doc.animation.bones, ...boneChannels },
  };
  // Ebeveyn kanallarının değerleri de kemik kimlikleridir; yenilerine taşınır.
  const parents = Object.fromEntries(
    Object.entries(clip.parentChannels ?? {}).flatMap(([oldId, channel]) => {
      const newId = boneMap.get(oldId);
      if (!newId) return [];
      const keys = channel.keys.map((k) => ({ ...k, value: boneMap.get(k.value) ?? k.value }));
      return [[newId, { keys }]];
    }),
  );
  const withParents0: Animation =
    Object.keys(parents).length > 0
      ? { ...merged, boneParents: { ...merged.boneParents, ...parents } }
      : merged;
  // Çizim sırası kanallarının değerleri alt katman kimlikleridir; yenilerine taşınır.
  const orders = Object.fromEntries(
    Object.entries(clip.orderChannels ?? {}).flatMap(([oldId, channel]) => {
      const newId = layerMap.get(oldId);
      return newId ? [[newId, remapOrderChannel(channel, layerMap)]] : [];
    }),
  );
  const withParents: Animation =
    Object.keys(orders).length > 0
      ? { ...withParents0, layerOrder: { ...withParents0.layerOrder, ...orders } }
      : withParents0;
  // Görünürlük kanalları katman ya da kemik kimliğiyle; değerleri kimlik değil.
  const visibility = Object.fromEntries(
    Object.entries(clip.visibilityChannels ?? {}).flatMap(([oldId, channel]) => {
      const newId = layerMap.get(oldId) ?? boneMap.get(oldId);
      return newId ? [[newId, channel]] : [];
    }),
  );
  const withVisibility: Animation =
    Object.keys(visibility).length > 0
      ? { ...withParents, visibility: { ...withParents.visibility, ...visibility } }
      : withParents;
  const animation = withStyleChannels(
    withVisibility,
    remapStyleChannels(clip.styleChannels, shapeMap),
  );
  const inserted = insertLayer(doc.layers, parentId, index, layer);
  // Aynı iskeletin içine yapıştırılan katman, aslının kemik bağlarını alır.
  const binds = clip.rigBindings;
  const rig = binds && rigOf({ ...doc, layers: inserted }, layer.id);
  const layers =
    binds && rig?.id === binds.rigId
      ? mapLayer(inserted, rig.id, (l) => {
          if (l.type !== "bone") return l;
          const remap = <T>(record: Readonly<Record<Id, T>>, map: ReadonlyMap<Id, Id>) =>
            Object.fromEntries(
              Object.entries(record).flatMap(([old, value]) => {
                const id = map.get(old);
                return id ? [[id, value] as const] : [];
              }),
            );
          return {
            ...l,
            layerBindings: { ...l.layerBindings, ...remap(binds.layerBindings, layerMap) },
            pointBindings: { ...l.pointBindings, ...remap(binds.pointBindings, pointMap) },
            flexiBindings: { ...l.flexiBindings, ...remap(binds.flexiBindings, layerMap) },
            pointWeights: { ...l.pointWeights, ...remap(binds.pointWeights, pointMap) },
          };
        })
      : inserted;
  return {
    command: patchDocument(doc, "Paste layer", { layers, animation }),
    layerId: layer.id,
    maps: { layers: layerMap, points: pointMap, bones: boneMap, shapes: shapeMap },
  };
}

/** Yapıştırmada eski → yeni kimlikler (aksiyonları yeni katmana taşımak için). */
export interface PasteMaps {
  readonly layers: ReadonlyMap<Id, Id>;
  readonly points: ReadonlyMap<Id, Id>;
  readonly bones: ReadonlyMap<Id, Id>;
  readonly shapes: ReadonlyMap<Id, Id>;
}

/** Şekilleri ve noktalarının kanallarını siler (Kes için). */
export function deleteShapes(doc: KareDocument, layerId: Id, shapeIds: ReadonlySet<Id>): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  const removed = layer.shapes.filter((s) => shapeIds.has(s.id));
  return patchDocument(doc, "Delete shapes", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "vector" ? { ...l, shapes: l.shapes.filter((s) => !shapeIds.has(s.id)) } : l,
    ),
    animation: withoutShapeChannels(
      { ...doc.animation, points: omitKeys(doc.animation.points, pointIdsOf(removed)) },
      removed.map((s) => s.id),
    ),
  });
}
