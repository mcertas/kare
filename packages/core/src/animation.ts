import { lerp, type Vec2 } from "@kare/geometry";
import { DEFAULT_INTERPOLATION, ease, getInterpolation, keyParams } from "./interpolation";
import type {
  BoneChannelProperty,
  AnimatableStyleProperty,
  StyleChannels,
  CameraProperty,
  AnimatableLayerProperty,
  Animation,
  Channel,
  KareDocument,
  Keyframe,
  Layer,
  LayerTransform,
  VisibilityValue,
} from "./document";
import type { Id } from "./ids";
import { flattenLayers, layerPointIds } from "./layers";

/** Bir kanalın adresi. */
export type ChannelRef =
  | { readonly kind: "layer"; readonly layerId: Id; readonly property: AnimatableLayerProperty }
  | { readonly kind: "point"; readonly pointId: Id }
  | { readonly kind: "bone"; readonly boneId: Id; readonly property: BoneChannelProperty }
  | { readonly kind: "switch"; readonly layerId: Id }
  /** Kemiğin canlandırılmış ebeveyni (v1.7). */
  | { readonly kind: "parent"; readonly boneId: Id }
  | { readonly kind: "style"; readonly shapeId: Id; readonly property: AnimatableStyleProperty }
  /** Sahne kamerası (v1.10). */
  | { readonly kind: "camera"; readonly property: CameraProperty }
  /** Grup, kemik ya da warp katmanının alt katmanlarının çizim sırası (v2.12). */
  | { readonly kind: "order"; readonly layerId: Id }
  /** Katmanın ya da kemiğin anahtarlanabilir görünürlüğü (v2.23); `id` katman ya da kemik. */
  | { readonly kind: "visibility"; readonly id: Id };

/** Kanal değeri: sayı, konum veya (switch kanalında) alt katman kimliği. */
export type ChannelValue = number | Vec2 | string;

export function channelKey(ref: ChannelRef): string {
  switch (ref.kind) {
    case "layer":
      return `layer:${ref.layerId}:${ref.property}`;
    case "point":
      return `point:${ref.pointId}`;
    case "bone":
      return `bone:${ref.boneId}:${ref.property}`;
    case "switch":
      return `switch:${ref.layerId}`;
    case "parent":
      return `parent:${ref.boneId}`;
    case "style":
      return `style:${ref.shapeId}:${ref.property}`;
    case "camera":
      return `camera:${ref.property}`;
    case "order":
      return `order:${ref.layerId}`;
    case "visibility":
      return `visibility:${ref.id}`;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;

/** İki `#rrggbb` rengini karıştırır (RGB'de doğrusal). */
export function mixColor(a: string, b: string, t: number): string {
  const channel = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  const out = [0, 1, 2].map((i) =>
    Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${out.join("")}`;
}

function mix<T extends ChannelValue>(a: T, b: T, t: number): T {
  // İki renk karışır; diğer metinler (switch kimlikleri, "none") karışmaz: sonraki anahtara
  // kadar öndeki geçerlidir.
  if (typeof a === "string" && typeof b === "string" && HEX.test(a) && HEX.test(b)) {
    return mixColor(a, b, t) as T;
  }
  if (typeof a === "string" || typeof b === "string") return a;
  if (typeof a === "number" && typeof b === "number") return (a + (b - a) * t) as T;
  return lerp(a as Vec2, b as Vec2, t) as T;
}

/**
 * Kanalın `frame` karesindeki değeri. İlk anahtardan önce ilk, sonuncudan sonra son değer;
 * arada iki anahtar, öndeki anahtarın geçiş türüyle karıştırılır. Cycle geçişi kareyi geri
 * eşler; Noise değere titreşim ekler (son anahtardan sonra da). `seed` kanalın adresidir:
 * farklı kanallar farklı titreşir.
 */
export function channelValue<T extends ChannelValue>(
  channel: Channel<T>,
  frame: number,
  seed = "",
): T | undefined {
  const { keys } = channel;
  const first = keys[0];
  if (!first) return undefined;
  if (frame <= first.frame) return first.value;

  // Anahtar sayısı küçük; doğrusal arama yeterli. `a`: karenin üstündeki ya da önündeki anahtar.
  let index = 0;
  while (index + 1 < keys.length && (keys[index + 1]?.frame ?? Infinity) <= frame) index++;
  const a = keys[index] ?? first;
  const b = keys[index + 1];
  if (frame === a.frame) return a.value;
  const kind = getInterpolation(a.interpolation);
  const params = keyParams(a.interpolation, a.params);
  if (kind.remap) {
    const mapped = kind.remap(frame, a.frame, params);
    // Geri eşlenen kare her zaman daha öndedir; döngüler iç içe olsa da biter.
    return mapped < frame ? channelValue(channel, mapped, seed) : a.value;
  }
  const base = b
    ? mix(
        a.value,
        b.value,
        ease(a.interpolation, (frame - a.frame) / (b.frame - a.frame), a.params),
      )
    : a.value;
  if (!kind.offset) return base;
  const noise = (suffix: string) =>
    kind.offset?.({ frame, from: a.frame, to: b?.frame, params, seed: seed + suffix }) ?? 0;
  if (typeof base === "number") return (base + noise("")) as T;
  if (typeof base === "string") return base;
  const v = base as Vec2;
  return { x: v.x + noise(":x"), y: v.y + noise(":y") } as T;
}

export function getChannel(
  animation: Animation,
  ref: ChannelRef,
): Channel<number> | Channel<Vec2> | Channel<string> | undefined {
  switch (ref.kind) {
    case "layer":
      return animation.layers[ref.layerId]?.[ref.property];
    case "point":
      return animation.points[ref.pointId];
    case "bone":
      return animation.bones[ref.boneId]?.[ref.property];
    case "switch":
      return animation.switches[ref.layerId];
    case "parent":
      return animation.boneParents?.[ref.boneId];
    case "style":
      return animation.shapes?.[ref.shapeId]?.[ref.property];
    case "camera":
      return animation.camera?.[ref.property];
    case "order":
      return animation.layerOrder?.[ref.layerId];
    case "visibility":
      return animation.visibility?.[ref.id];
  }
}

/** Anahtarı ekler veya aynı karedeki anahtarı değiştirir; sıralamayı korur. */
export function upsertKey<T>(channel: Channel<T> | undefined, key: Keyframe<T>): Channel<T> {
  const keys = (channel?.keys ?? []).filter((k) => k.frame !== key.frame);
  const index = keys.findIndex((k) => k.frame > key.frame);
  return {
    keys: index === -1 ? [...keys, key] : [...keys.slice(0, index), key, ...keys.slice(index)],
  };
}

/** Kaydın bir anahtarı çıkarılmış kopyası (değiştirilemez veri için `delete` yerine). */
export function omitKeys<T>(
  record: Readonly<Record<string, T>>,
  keys: Iterable<string>,
): Record<string, T> {
  const omit = new Set(keys);
  return Object.fromEntries(Object.entries(record).filter(([key]) => !omit.has(key)));
}

/** Kanalı değiştirir; boş ya da `undefined` kanal silinir (özellik kayıtlı değerine döner). */
export function withChannel(
  animation: Animation,
  ref: ChannelRef,
  channel: Channel<ChannelValue> | undefined,
): Animation {
  const keep = !!channel && channel.keys.length > 0;
  if (ref.kind === "point") {
    const points = keep
      ? { ...animation.points, [ref.pointId]: channel as Channel<Vec2> }
      : omitKeys(animation.points, [ref.pointId]);
    return { ...animation, points };
  }
  if (ref.kind === "switch") {
    const switches = keep
      ? { ...animation.switches, [ref.layerId]: channel as Channel<string> }
      : omitKeys(animation.switches, [ref.layerId]);
    return { ...animation, switches };
  }
  if (ref.kind === "parent") {
    const all = animation.boneParents ?? {};
    const boneParents = keep
      ? { ...all, [ref.boneId]: channel as Channel<string> }
      : omitKeys(all, [ref.boneId]);
    if (Object.keys(boneParents).length > 0) return { ...animation, boneParents };
    const { boneParents: _removed, ...rest } = animation;
    void _removed;
    return rest;
  }
  if (ref.kind === "order") {
    const all = animation.layerOrder ?? {};
    const layerOrder = keep
      ? { ...all, [ref.layerId]: channel as Channel<string> }
      : omitKeys(all, [ref.layerId]);
    if (Object.keys(layerOrder).length > 0) return { ...animation, layerOrder };
    const { layerOrder: _removed, ...rest } = animation;
    void _removed;
    return rest;
  }
  if (ref.kind === "visibility") {
    const all = animation.visibility ?? {};
    const visibility = keep
      ? { ...all, [ref.id]: channel as Channel<VisibilityValue> }
      : omitKeys(all, [ref.id]);
    if (Object.keys(visibility).length > 0) return { ...animation, visibility };
    const { visibility: _removed, ...rest } = animation;
    void _removed;
    return rest;
  }
  if (ref.kind === "camera") {
    const all = animation.camera ?? {};
    const camera = keep
      ? { ...all, [ref.property]: channel as Channel<number> }
      : omitKeys(all, [ref.property]);
    if (Object.keys(camera).length > 0) return { ...animation, camera };
    const { camera: _removed, ...rest } = animation;
    void _removed;
    return rest;
  }
  if (ref.kind === "style") {
    const all = animation.shapes ?? {};
    const current = all[ref.shapeId] ?? {};
    const styleChannels = keep
      ? { ...current, [ref.property]: channel }
      : omitKeys(current as Record<string, unknown>, [ref.property]);
    const shapes =
      Object.keys(styleChannels).length > 0
        ? { ...all, [ref.shapeId]: styleChannels as StyleChannels }
        : omitKeys(all, [ref.shapeId]);
    if (Object.keys(shapes).length > 0) return { ...animation, shapes };
    const { shapes: _removed, ...rest } = animation;
    void _removed;
    return rest;
  }
  if (ref.kind === "bone") {
    const current = animation.bones[ref.boneId] ?? {};
    const boneChannels = keep
      ? { ...current, [ref.property]: channel as Channel<number> }
      : omitKeys(current, [ref.property]);
    const bones =
      Object.keys(boneChannels).length > 0
        ? { ...animation.bones, [ref.boneId]: boneChannels }
        : omitKeys(animation.bones, [ref.boneId]);
    return { ...animation, bones };
  }
  const current = animation.layers[ref.layerId] ?? {};
  const layerChannels = keep
    ? { ...current, [ref.property]: channel as Channel<number> }
    : omitKeys(current, [ref.property]);
  const layers =
    Object.keys(layerChannels).length > 0
      ? { ...animation.layers, [ref.layerId]: layerChannels }
      : omitKeys(animation.layers, [ref.layerId]);
  return { ...animation, layers };
}

/**
 * Bir özelliğe `frame` karesinde değer yazar (otomatik anahtar):
 * - Kanalı yoksa ve kare 0 ise kayıtlı değer değişmeli; `null` döner, çağıran bunu yapar.
 * - Kanalı yoksa ve kare 0 değilse kanal açılır: 0. kareye eski değer, bu kareye yeni değer.
 * - Kanalı varsa bu karedeki anahtar eklenir veya güncellenir.
 */
export function autoKey<T extends ChannelValue>(
  channel: Channel<T> | undefined,
  base: T,
  frame: number,
  value: T,
  interpolation = DEFAULT_INTERPOLATION,
): Channel<T> | null {
  if (!channel && frame === 0) return null;
  const start = channel ?? { keys: [{ frame: 0, value: base, interpolation }] };
  const existing = start.keys.find((k) => k.frame === frame);
  // Var olan anahtarın geçişi ve ayarları korunur; yalnızca değeri değişir.
  return upsertKey(start, {
    frame,
    value,
    interpolation: existing?.interpolation ?? interpolation,
    ...(existing?.params ? { params: existing.params } : {}),
  });
}

const TRANSFORM_PROPERTIES = ["x", "y", "rotation", "scaleX", "scaleY"] as const;

export function baseLayerValue(layer: Layer, property: AnimatableLayerProperty): number {
  if (property === "opacity") return layer.opacity;
  if (property === "path") return layer.followPath?.progress ?? 0;
  if (property === "reveal") return layer.type === "vector" ? (layer.text?.reveal ?? 1) : 1;
  if (property === "hue") return layer.effects?.hue ?? 0;
  if (property === "saturation") return layer.effects?.saturation ?? 1;
  if (property === "brightness") return layer.effects?.brightness ?? 1;
  if (property === "tint") return layer.effects?.tint?.amount ?? 0;
  if (property === "glow") return layer.effects?.glow?.opacity ?? 0;
  if (property === "rate") return layer.type === "particles" ? layer.particles.rate : 0;
  return layer.transform[property];
}

/** Katmanın `frame` karesindeki dönüşümü ve saydamlığı. */
export function evaluateLayerProperties(
  animation: Animation,
  layer: Layer,
  frame: number,
): { transform: LayerTransform; opacity: number; path: number; reveal: number } {
  const channels = animation.layers[layer.id];
  const path = layer.followPath?.progress ?? 0;
  const reveal = baseLayerValue(layer, "reveal");
  if (!channels) return { transform: layer.transform, opacity: layer.opacity, path, reveal };
  const value = (property: AnimatableLayerProperty) => {
    const channel = channels[property];
    return (
      (channel && channelValue(channel, frame, `layer:${layer.id}:${property}`)) ??
      baseLayerValue(layer, property)
    );
  };
  const transform = { ...layer.transform };
  for (const property of TRANSFORM_PROPERTIES) transform[property] = value(property);
  return {
    transform,
    opacity: value("opacity"),
    path: layer.followPath ? value("path") : path,
    reveal: value("reveal"),
  };
}

/** Katmanın veya noktalarının herhangi bir kanalı var mı? */
export function isLayerTransformAnimated(doc: KareDocument, layerId: Id): boolean {
  const channels = doc.animation.layers[layerId];
  return !!channels && TRANSFORM_PROPERTIES.some((p) => channels[p] !== undefined);
}

/**
 * Bir katmanın (vektörse noktalarının, warp ise ızgara noktalarının, kemik katmanıysa
 * kemiklerinin) bütün kanalları.
 */
/** Her kanalın (`channelKey`) sahibi katman; zaman çizelgesi katman zamanı için kullanır. */
export function channelOwners(doc: KareDocument): Map<string, Id> {
  const owners = new Map<string, Id>();
  for (const { layer } of flattenLayers(doc.layers)) {
    for (const ref of layerChannelRefs(doc, layer)) owners.set(channelKey(ref), layer.id);
  }
  return owners;
}

export function layerChannelRefs(doc: KareDocument, layer: Layer): ChannelRef[] {
  const refs: ChannelRef[] = [];
  const channels = doc.animation.layers[layer.id] ?? {};
  for (const property of Object.keys(channels) as AnimatableLayerProperty[]) {
    refs.push({ kind: "layer", layerId: layer.id, property });
  }
  for (const pointId of layerPointIds(layer)) {
    if (doc.animation.points[pointId]) refs.push({ kind: "point", pointId });
  }
  if (layer.type === "vector") {
    for (const shape of layer.shapes) {
      const styleChannels = doc.animation.shapes?.[shape.id] ?? {};
      for (const property of Object.keys(styleChannels) as AnimatableStyleProperty[]) {
        refs.push({ kind: "style", shapeId: shape.id, property });
      }
    }
  }
  // Switch katmanında görünen alt katman, kemik katmanında etkin kemik seti.
  if (
    (layer.type === "switch" || layer.type === "bone" || layer.type === "raster") &&
    doc.animation.switches[layer.id]
  ) {
    refs.push({ kind: "switch", layerId: layer.id });
  }
  // Çizim sırası (v2.12); kanal kapalı katmanda da görünür ki anahtarlar silinebilsin.
  if (
    (layer.type === "group" || layer.type === "bone" || layer.type === "warp") &&
    doc.animation.layerOrder?.[layer.id]
  ) {
    refs.push({ kind: "order", layerId: layer.id });
  }
  // Anahtarlanabilir görünürlük (v2.23): katmanın kendisi ve kemik katmanında kemikleri.
  if (doc.animation.visibility?.[layer.id]) refs.push({ kind: "visibility", id: layer.id });
  if (layer.type === "bone") {
    for (const bone of layer.bones) {
      if (doc.animation.boneParents?.[bone.id]) refs.push({ kind: "parent", boneId: bone.id });
      if (doc.animation.visibility?.[bone.id]) refs.push({ kind: "visibility", id: bone.id });
    }
  }
  if (layer.type === "bone") {
    for (const bone of layer.bones) {
      const boneChannels = doc.animation.bones[bone.id] ?? {};
      for (const property of Object.keys(boneChannels) as BoneChannelProperty[]) {
        refs.push({ kind: "bone", boneId: bone.id, property });
      }
    }
  }
  return refs;
}

/** Silinen şekillerin stil kanallarını çıkarır; hiç kalmazsa `shapes` alanı da kalkar. */
export function withoutShapeChannels(animation: Animation, shapeIds: Iterable<Id>): Animation {
  if (!animation.shapes) return animation;
  const shapes = omitKeys(animation.shapes, shapeIds);
  if (Object.keys(shapes).length === Object.keys(animation.shapes).length) return animation;
  if (Object.keys(shapes).length > 0) return { ...animation, shapes };
  const { shapes: _removed, ...rest } = animation;
  void _removed;
  return rest;
}

/**
 * Silinen kemiklerin ebeveyn kanallarını kaldırır; başka kemiklerin anahtarlarında silinen
 * kemik ebeveyn olarak geçiyorsa `parentOf` (silinen kemiğin ebeveyni, kök için "") konur.
 */
export function withoutBoneParents(
  animation: Animation,
  removed: ReadonlySet<Id>,
  parentOf: (id: Id) => Id | null = () => null,
): Animation {
  const all = animation.boneParents;
  if (!all) return animation;
  let changed = false;
  const next: Record<Id, Channel<string>> = {};
  for (const [boneId, channel] of Object.entries(all)) {
    if (removed.has(boneId)) {
      changed = true;
      continue;
    }
    if (channel.keys.some((k) => removed.has(k.value))) {
      changed = true;
      next[boneId] = {
        ...channel,
        keys: channel.keys.map((k) =>
          removed.has(k.value) ? { ...k, value: parentOf(k.value) ?? "" } : k,
        ),
      };
    } else {
      next[boneId] = channel;
    }
  }
  if (!changed) return animation;
  if (Object.keys(next).length > 0) return { ...animation, boneParents: next };
  const { boneParents: _gone, ...rest } = animation;
  void _gone;
  return rest;
}
