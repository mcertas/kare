import type { Vec2 } from "@kare/geometry";
import { isColorEffectProperty, withEffectBase } from "../effects";
import {
  autoKey,
  baseLayerValue,
  channelKey,
  getChannel,
  layerChannelRefs,
  upsertKey,
  withChannel,
  type ChannelRef,
  type ChannelValue,
} from "../animation";
import type { Command } from "../command";
import type {
  AnimatableBoneProperty,
  AnimatableLayerProperty,
  Animation,
  Channel,
  KareDocument,
  Keyframe,
  Layer,
} from "../document";
import type { Id } from "../ids";
import { DEFAULT_INTERPOLATION } from "../interpolation";
import { findLayer, mapLayer } from "../layers";

/**
 * Dokümanın verilen alanlarını değiştiren komut; önceki ve sonraki değerleri yakalar.
 * Yalnızca dokunulan alanlar (ör. `animation`, `layers`) geri yüklenir.
 */
export type DocumentPatch = Partial<
  Pick<
    KareDocument,
    | "layers"
    | "animation"
    | "audio"
    | "markers"
    | "actions"
    | "brushes"
    | "textures"
    | "clips"
    | "comps"
    | "camera"
    | "symbols"
    | "palette"
    | "scenes"
    | "meta"
  >
>;

export function patchDocument(doc: KareDocument, label: string, next: DocumentPatch): Command {
  const previous: DocumentPatch = Object.fromEntries(
    (Object.keys(next) as (keyof DocumentPatch)[]).map((key) => [key, doc[key]]),
  );
  return {
    label,
    apply: (d) => ({ ...d, ...next }),
    revert: (d) => ({ ...d, ...previous }),
  };
}

/** Bir anahtarın adresi. */
export interface KeyRef {
  readonly channel: ChannelRef;
  readonly frame: number;
}

export type LayerValues = Partial<Record<AnimatableLayerProperty, number>>;

/**
 * Katman özelliklerini `frame` karesinde ayarlar (otomatik anahtar): kanalı olmayan özellik
 * 0. karede kayıtlı değerini değiştirir, başka karede kanal açar; kanalı olan özellik bu
 * karedeki anahtarını yazar.
 */
export function setLayerValues(
  doc: KareDocument,
  layerId: Id,
  values: LayerValues,
  frame: number,
  label = "Transform layer",
  interpolation = DEFAULT_INTERPOLATION,
): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Layer not found: ${layerId}`);

  let animation = doc.animation;
  let baseTransform = layer.transform;
  let baseOpacity = layer.opacity;
  let baseProgress = layer.followPath?.progress;
  let baseReveal = layer.type === "vector" ? layer.text?.reveal : undefined;
  let baseEffects = layer.effects;
  let baseRate = layer.type === "particles" ? layer.particles.rate : undefined;
  for (const [property, value] of Object.entries(values) as [AnimatableLayerProperty, number][]) {
    const ref: ChannelRef = { kind: "layer", layerId, property };
    const current = animation.layers[layerId]?.[property];
    const keyed = autoKey(current, baseLayerValue(layer, property), frame, value, interpolation);
    if (keyed) animation = withChannel(animation, ref, keyed);
    else if (property === "opacity") baseOpacity = value;
    // Yol ilerlemesinin kayıtlı değeri yol izleme ayarındadır (dönüşümde değil).
    else if (property === "path") baseProgress = value;
    else if (property === "reveal") baseReveal = value;
    // Parçacık sıklığının kayıtlı değeri parçacık ayarlarında (v2.24).
    else if (property === "rate") baseRate = value;
    // Renk efektlerinin kayıtlı değerleri efekt ayarlarında (v2.23).
    else if (isColorEffectProperty(property)) {
      baseEffects = withEffectBase(baseEffects, property, value);
    } else baseTransform = { ...baseTransform, [property]: value };
  }

  const progressChanged =
    layer.followPath !== undefined && baseProgress !== layer.followPath.progress;
  const revealChanged =
    layer.type === "vector" && layer.text !== undefined && baseReveal !== layer.text.reveal;
  const rateChanged = layer.type === "particles" && baseRate !== layer.particles.rate;
  const baseChanged =
    rateChanged ||
    baseTransform !== layer.transform ||
    baseOpacity !== layer.opacity ||
    progressChanged ||
    revealChanged ||
    baseEffects !== layer.effects;
  return patchDocument(doc, label, {
    ...(animation !== doc.animation ? { animation } : {}),
    ...(baseChanged
      ? {
          layers: mapLayer(doc.layers, layerId, (l) => ({
            ...l,
            transform: baseTransform,
            opacity: baseOpacity,
            ...(baseEffects !== layer.effects ? { effects: baseEffects } : {}),
            ...(l.followPath && progressChanged
              ? { followPath: { ...l.followPath, progress: baseProgress ?? 0 } }
              : {}),
            ...(l.type === "particles" && rateChanged
              ? { particles: { ...l.particles, rate: Math.max(0, baseRate ?? 0) } }
              : {}),
            ...(l.type === "vector" && l.text && revealChanged
              ? { text: { ...l.text, reveal: baseReveal ?? 1 } }
              : {}),
          })),
        }
      : {}),
  });
}

/**
 * Nokta konumlarını otomatik anahtar kuralıyla günceller. Kayıtlı (taban) konumları değişen
 * noktalar için `editBase` çağrılır; animasyonlu konumlar kanallara yazılır.
 */
export function keyPointPositions(
  doc: KareDocument,
  positions: ReadonlyMap<Id, Vec2>,
  basePositions: ReadonlyMap<Id, Vec2>,
  frame: number,
  interpolation = DEFAULT_INTERPOLATION,
): { animation: Animation; baseChanges: Map<Id, Vec2> } {
  let animation = doc.animation;
  const baseChanges = new Map<Id, Vec2>();
  for (const [pointId, value] of positions) {
    const base = basePositions.get(pointId);
    if (!base) continue;
    const keyed = autoKey(animation.points[pointId], base, frame, value, interpolation);
    if (keyed) animation = withChannel(animation, { kind: "point", pointId }, keyed);
    else baseChanges.set(pointId, value);
  }
  return { animation, baseChanges };
}

/**
 * Katmanın verilen özelliklerine ve noktalarına bu karede anahtar koyar. Değerler genellikle
 * katmanın bu karedeki çözülmüş değerleridir (görüntü değişmez, yalnızca anahtar eklenir).
 */
export function keyLayer(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  values: {
    layer: Partial<Record<AnimatableLayerProperty, number>>;
    points: ReadonlyMap<Id, Vec2>;
    /** Kemik katmanında kemiklerin değerleri. */
    bones?: ReadonlyMap<Id, Partial<Record<AnimatableBoneProperty, number>>>;
    /** Switch katmanında görünen alt katman. */
    switchChild?: Id;
  },
  interpolation = DEFAULT_INTERPOLATION,
): Command {
  let animation = doc.animation;
  for (const [property, value] of Object.entries(values.layer) as [
    AnimatableLayerProperty,
    number,
  ][]) {
    const ref: ChannelRef = { kind: "layer", layerId, property };
    const channel = animation.layers[layerId]?.[property];
    animation = withChannel(animation, ref, upsertKey(channel, { frame, value, interpolation }));
  }
  for (const [pointId, value] of values.points) {
    const channel = animation.points[pointId];
    animation = withChannel(
      animation,
      { kind: "point", pointId },
      upsertKey(channel, { frame, value, interpolation }),
    );
  }
  for (const [boneId, boneValues] of values.bones ?? []) {
    for (const [property, value] of Object.entries(boneValues) as [
      AnimatableBoneProperty,
      number,
    ][]) {
      const channel = animation.bones[boneId]?.[property];
      animation = withChannel(
        animation,
        { kind: "bone", boneId, property },
        upsertKey(channel, { frame, value, interpolation }),
      );
    }
  }
  if (values.switchChild !== undefined) {
    animation = withChannel(
      animation,
      { kind: "switch", layerId },
      upsertKey(animation.switches[layerId], {
        frame,
        value: values.switchChild,
        interpolation: "step",
      }),
    );
  }
  return patchDocument(doc, "Add keys", { animation });
}

function editKeys(
  doc: KareDocument,
  refs: readonly KeyRef[],
  label: string,
  edit: <T extends ChannelValue>(channel: Channel<T>, frames: ReadonlySet<number>) => Channel<T>,
): Command {
  const byChannel = new Map<string, { channel: ChannelRef; frames: Set<number> }>();
  for (const ref of refs) {
    const key = channelKey(ref.channel);
    const entry = byChannel.get(key) ?? { channel: ref.channel, frames: new Set<number>() };
    entry.frames.add(ref.frame);
    byChannel.set(key, entry);
  }
  let animation = doc.animation;
  for (const { channel: ref, frames } of byChannel.values()) {
    const channel = getChannel(animation, ref);
    if (channel)
      animation = withChannel(animation, ref, edit(channel as Channel<ChannelValue>, frames));
  }
  return patchDocument(doc, label, { animation });
}

/** Anahtarları siler; anahtarı kalmayan özellik kayıtlı değerine döner. */
export function deleteKeys(doc: KareDocument, refs: readonly KeyRef[]): Command {
  return editKeys(doc, refs, "Delete keys", (channel, frames) => ({
    keys: channel.keys.filter((k) => !frames.has(k.frame)),
  }));
}

/**
 * Anahtarları `delta` kare kaydırır (en erken 0. kare). Hedef karede seçili olmayan bir
 * anahtar varsa taşınanla değiştirilir.
 */
export function moveKeys(
  doc: KareDocument,
  refs: readonly KeyRef[],
  delta: number,
  { ripple = false }: { ripple?: boolean } = {},
): Command {
  return editKeys(doc, refs, ripple ? "Ripple move keys" : "Move keys", (channel, frames) => {
    // Ripple: aynı kanalda seçili son anahtardan sonrakiler de aynı miktarda kayar, aralar korunur.
    const last = Math.max(...frames);
    const moves = (k: { frame: number }) => frames.has(k.frame) || (ripple && k.frame > last);
    return retime(channel, moves, (frame) => frame + delta);
  });
}

/**
 * Anahtarları yeni karelerine taşır: `moves` seçili anahtarlar `to` ile yeni kareye gider (en
 * erken 0). Hedef karede taşınmayan bir anahtar varsa taşınanla değiştirilir.
 */
function retime<T>(
  channel: Channel<T>,
  moves: (key: Keyframe<T>) => boolean,
  to: (frame: number) => number,
): Channel<T> {
  const moving = channel.keys.filter(moves);
  let next: Channel<T> = { keys: channel.keys.filter((k) => !moves(k)) };
  for (const key of moving) {
    next = upsertKey(next, { ...key, frame: Math.max(0, Math.round(to(key.frame))) });
  }
  return next;
}

/**
 * Anahtarlar arasındaki süreyi `pivot` karesine göre `factor` katına çıkarır (2: iki kat yavaş,
 * 0,5: iki kat hızlı). Kareler tam sayıya yuvarlanır; aynı kareye düşen anahtarlardan sonraki
 * kalır.
 */
export function scaleKeys(
  doc: KareDocument,
  refs: readonly KeyRef[],
  pivot: number,
  factor: number,
): Command {
  if (!(factor > 0)) throw new Error(`Scale factor must be positive: ${factor}`);
  return editKeys(doc, refs, "Scale keys", (channel, frames) =>
    retime(
      channel,
      (k) => frames.has(k.frame),
      (frame) => pivot + (frame - pivot) * factor,
    ),
  );
}

const REVERSED: Readonly<Record<string, string>> = { "ease-in": "ease-out", "ease-out": "ease-in" };

/**
 * Anahtarların sırasını ters çevirir: ilk anahtarın değeri son kareye gider. Geçiş iki anahtar
 * arasındaki parçanındır ve parçayla birlikte döner: yavaşlayarak biten hareket yavaş başlar.
 */
export function reverseKeys(doc: KareDocument, refs: readonly KeyRef[]): Command {
  const frames = refs.map((r) => r.frame);
  const sum = Math.min(...frames) + Math.max(...frames);
  return editKeys(doc, refs, "Reverse keys", (channel, selected) => {
    const moving = channel.keys.filter((k) => selected.has(k.frame));
    const last = moving.at(-1);
    let next: typeof channel = { keys: channel.keys.filter((k) => !selected.has(k.frame)) };
    moving.forEach((key, i) => {
      const segment = i > 0 ? moving[i - 1] : last;
      if (!segment) return;
      const turned = i > 0;
      const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = segment.params ?? [];
      const params =
        turned && segment.interpolation === "bezier" && segment.params
          ? [1 - x2, 1 - y2, 1 - x1, 1 - y1]
          : segment.params;
      next = upsertKey(next, {
        frame: sum - key.frame,
        value: key.value,
        interpolation: turned
          ? (REVERSED[segment.interpolation] ?? segment.interpolation)
          : segment.interpolation,
        ...(params ? { params } : {}),
      });
    });
    return next;
  });
}

export function setKeysInterpolation(
  doc: KareDocument,
  refs: readonly KeyRef[],
  interpolation: string,
): Command {
  return editKeys(doc, refs, "Change interpolation", (channel, frames) => ({
    keys: channel.keys.map((k) => {
      if (!frames.has(k.frame) || k.interpolation === interpolation) return k;
      // Başka türün ayarları yeni türde anlamsızdır; varsayılanlara dönülür.
      return { frame: k.frame, value: k.value, interpolation };
    }),
  }));
}

/** Anahtarların geçiş ayarlarını değiştirir (ör. eğri editöründe Bézier kolları). */
export function setKeysParams(
  doc: KareDocument,
  refs: readonly KeyRef[],
  params: readonly number[],
): Command {
  return editKeys(doc, refs, "Edit curve", (channel, frames) => ({
    keys: channel.keys.map((k) => (frames.has(k.frame) ? { ...k, params: [...params] } : k)),
  }));
}

/** Panoya kopyalanmış anahtar: kanalı ve ilk kopyalanan kareye göre uzaklığı. */
export interface ClipboardKey {
  readonly channel: ChannelRef;
  readonly offset: number;
  readonly key: Keyframe<ChannelValue>;
}

export function copyKeys(doc: KareDocument, refs: readonly KeyRef[]): ClipboardKey[] {
  const first = Math.min(...refs.map((r) => r.frame));
  return refs.flatMap((ref) => {
    const key = getChannel(doc.animation, ref.channel)?.keys.find((k) => k.frame === ref.frame);
    return key ? [{ channel: ref.channel, offset: ref.frame - first, key }] : [];
  });
}

/** Kopyalanan anahtarları `frame` karesinden başlayarak yapıştırır. */
export function pasteKeys(
  doc: KareDocument,
  clipboard: readonly ClipboardKey[],
  frame: number,
): Command {
  let animation = doc.animation;
  for (const { channel: ref, offset, key } of clipboard) {
    // Silinmiş katmana/noktaya ait anahtarlar yapıştırılmaz.
    if (ref.kind === "layer" && !findLayer(doc, ref.layerId)) continue;
    const channel = getChannel(animation, ref) as Channel<ChannelValue> | undefined;
    animation = withChannel(animation, ref, upsertKey(channel, { ...key, frame: frame + offset }));
  }
  return patchDocument(doc, "Paste keys", { animation });
}

/** Katmanın ve vektörse noktalarının bu karedeki bütün anahtarlarının adresleri. */
export function layerKeysAt(doc: KareDocument, layer: Layer, frame: number): KeyRef[] {
  return layerChannelRefs(doc, layer).flatMap((channel) =>
    getChannel(doc.animation, channel)?.keys.some((k) => k.frame === frame)
      ? [{ channel, frame }]
      : [],
  );
}

/** Tek anahtarın değerini değiştirir (ör. eğri editöründe anahtarı yukarı/aşağı sürüklemek). */
export function setKeyValue(doc: KareDocument, ref: KeyRef, value: ChannelValue): Command {
  return editKeys(doc, [ref], "Edit key value", (channel, frames) => ({
    keys: channel.keys.map((k) =>
      frames.has(k.frame) ? { ...k, value: value as typeof k.value } : k,
    ),
  }));
}
