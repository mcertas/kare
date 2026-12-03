import { autoKey, withChannel } from "../animation";
import type { Command } from "../command";
import type { Channel, KareDocument, VisibilityValue } from "../document";
import type { Id } from "../ids";
import { findLayer, layerKeyFrame, mapLayer } from "../layers";
import { HIDDEN, VISIBLE } from "../visibility";
import { patchDocument } from "./animation";

// Görünürlüğü gösterme/gizleme komutları (v2.23). Moho gibi: 0. karede (kanal yokken) katmanın
// kayıtlı görünürlüğü değişir, başka karede o kareden itibaren geçerli bir anahtar yazılır.

const STEP = "step";

const value = (visible: boolean): VisibilityValue => (visible ? VISIBLE : HIDDEN);

/** Bütün değerleri gizli yapar (katmanın kayıtlı görünürlüğü kanala aktarılırken). */
function allHidden(channel: Channel<VisibilityValue>): Channel<VisibilityValue> {
  return { ...channel, keys: channel.keys.map((k) => ({ ...k, value: HIDDEN })) };
}

/**
 * Katmanı `frame` karesinden (ana zaman) itibaren gösterir ya da gizler. `frame` `null` ise
 * (ör. aksiyon düzenlenirken) ya da 0. karede kanal yoksa yalnızca kayıtlı görünürlük değişir:
 * katman her karede gizlenir/görünür. Kayıtlı görünürlüğü kapalı katmana anahtar yazılırken
 * kapalılık kanala taşınır (öteki karelerde gizli kalır), kayıtlı görünürlük açılır.
 */
export function setLayerVisibility(
  doc: KareDocument,
  layerId: Id,
  visible: boolean,
  frame: number | null,
): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Layer not found: ${layerId}`);
  const label = visible ? "Show layer" : "Hide layer";
  const current = doc.animation.visibility?.[layerId];
  const setStored = (on: boolean) => mapLayer(doc.layers, layerId, (l) => ({ ...l, visible: on }));
  if (frame === null || (!current && layerKeyFrame(doc, layerId, frame) === 0)) {
    return patchDocument(doc, label, { layers: setStored(visible) });
  }
  const local = layerKeyFrame(doc, layerId, frame);
  const start = layer.visible ? current : current && allHidden(current);
  const channel = autoKey(start, value(layer.visible), local, value(visible), STEP);
  return patchDocument(doc, label, {
    ...(layer.visible ? {} : { layers: setStored(true) }),
    animation: withChannel(doc.animation, { kind: "visibility", id: layerId }, channel ?? start),
  });
}

/**
 * Kemiği `frame` karesinden (kemik katmanının kendi karesi, kemik komutları gibi) itibaren
 * gösterir ya da gizler: gizli kemiğe bağlı
 * katmanlar ve bütün noktaları ona bağlı şekiller o karelerde çizilmez. Kemiğin kayıtlı bir
 * görünürlüğü yoktur; 0. karede de anahtar yazılır. Kanal yalnızca "görünür" kalırsa silinir.
 */
export function setBoneVisibility(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  visible: boolean,
  frame: number,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone" || !layer.bones.some((b) => b.id === boneId)) {
    throw new Error(`Bone not found: ${boneId}`);
  }
  const local = Math.max(0, Math.round(frame));
  const current = doc.animation.visibility?.[boneId];
  const channel = autoKey(current, VISIBLE, local, value(visible), STEP) ?? {
    keys: [{ frame: local, value: value(visible), interpolation: STEP }],
  };
  const useless = channel.keys.every((k) => k.value === VISIBLE);
  return patchDocument(doc, visible ? "Show bone's drawing" : "Hide bone's drawing", {
    animation: withChannel(
      doc.animation,
      { kind: "visibility", id: boneId },
      useless ? undefined : channel,
    ),
  });
}
