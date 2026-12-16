import { withChannel } from "../animation";
import type { Command } from "../command";
import type { KareDocument } from "../document";
import type { Id } from "../ids";
import { patchDocument } from "./animation";

/** `frame` karesinde geçerli anahtarın sırası; yoksa -1. */
const shownKey = (keys: readonly { readonly frame: number }[], frame: number) =>
  keys.filter((k) => k.frame <= frame).length - 1;

/**
 * Kare kare çizimde (switch ya da raster katmanı) `frame` karesinde görünen çizimi `count` kare
 * tutar ("ikişer kare"): sonraki çizimler, aralarındaki süre korunarak kayar. Ardından çizim
 * gelmiyorsa değişecek bir şey yoktur, `null` döner.
 */
export function holdDrawing(
  doc: KareDocument,
  layerId: Id,
  frame: number,
  count: number,
): Command | null {
  const channel = doc.animation.switches[layerId];
  const shown = shownKey(channel?.keys ?? [], frame);
  const key = channel?.keys[shown];
  const next = channel?.keys[shown + 1];
  if (!channel || !key || !next) return null;
  const delta = key.frame + Math.max(1, Math.round(count)) - next.frame;
  const keys = channel.keys.map((k, i) => (i > shown ? { ...k, frame: k.frame + delta } : k));
  return patchDocument(doc, "Hold drawing", {
    ...(delta === 0
      ? {}
      : {
          animation: withChannel(doc.animation, { kind: "switch", layerId }, { ...channel, keys }),
        }),
  });
}

/** Görünen çizimin kaç kare tutulduğu; ardından çizim gelmiyorsa `null`. */
export function drawingHold(doc: KareDocument, layerId: Id, frame: number): number | null {
  const keys = doc.animation.switches[layerId]?.keys ?? [];
  const shown = shownKey(keys, frame);
  const key = keys[shown];
  const next = keys[shown + 1];
  return key && next ? next.frame - key.frame : null;
}
