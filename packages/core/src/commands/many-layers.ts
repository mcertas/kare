import type { Command } from "../command";
import type { ContainerLayer, KareDocument } from "../document";
import type { Id } from "../ids";
import { flattenLayers, isContainer, locateLayer } from "../layers";
import { flexiBindLayer, canFlexiBind, rigOf } from "./bones";
import {
  canGroupLayer,
  canMoveLayer,
  deleteLayer,
  moveLayer,
  moveLayerAt,
  wrapLayer,
  type DropPosition,
} from "./layers";

// Birkaç katmanla birlikte yapılan işler (katman listesinde çoklu seçim, ADR 0086). Her biri tek
// katman komutlarının zinciridir ve tek geri alma adımı olur.

/** Adımları sırayla uygulayıp tek komutta toplar. */
export function chainCommands(
  doc: KareDocument,
  label: string,
  steps: readonly ((d: KareDocument) => Command | null)[],
): Command {
  let next = doc;
  for (const step of steps) next = step(next)?.apply(next) ?? next;
  const keys = [...new Set([...Object.keys(doc), ...Object.keys(next)])] as (keyof KareDocument)[];
  const changed = keys.filter((key) => next[key] !== doc[key]);
  const touched = new Set<string>(changed);
  // Değişen alanlar `from` dokümanından, ötekiler uygulanan dokümandan.
  const take = (from: KareDocument) => (d: KareDocument) =>
    Object.fromEntries([
      ...Object.entries(d).filter(([key]) => !touched.has(key)),
      ...Object.entries(from).filter(([key]) => touched.has(key)),
    ]) as unknown as KareDocument;
  return { label, apply: take(next), revert: take(doc) };
}

/**
 * Birlikte işlenecek katmanlar, alttan üste: silinmiş olanlar ve üst katmanı da seçili olanlar
 * (onunla birlikte gittikleri için) çıkarılır.
 */
export function topLayers(doc: KareDocument, ids: ReadonlySet<Id>): Id[] {
  return flattenLayers(doc.layers).flatMap(({ layer }) => {
    if (!ids.has(layer.id)) return [];
    const inside = locateLayer(doc.layers, layer.id)?.ancestors.some((a) => ids.has(a.id));
    return inside ? [] : [layer.id];
  });
}

export function deleteLayers(doc: KareDocument, ids: ReadonlySet<Id>): Command {
  return chainCommands(
    doc,
    "Delete layers",
    topLayers(doc, ids).map((id) => (d) => deleteLayer(d, id)),
  );
}

/** Katmanları, en üsttekinin yerinde duran boş kabın içine alır; aralarındaki sıra korunur. */
export function wrapLayers(
  doc: KareDocument,
  ids: ReadonlySet<Id>,
  container: ContainerLayer,
  label: string,
): Command | null {
  const order = topLayers(doc, ids).filter((id) => canGroupLayer(doc, id));
  const top = order.at(-1);
  if (top === undefined) return null;
  let above = top;
  return chainCommands(doc, label, [
    (d) => wrapLayer(d, top, container, label).command,
    ...order
      .slice(0, -1)
      .reverse()
      .map((id) => (d: KareDocument) => {
        const command = moveLayer(d, id, above, "below");
        above = id;
        return command;
      }),
  ]);
}

/** Katmanları iskeletin en üstüne koyar; `bend`: kemiklerle bükülsün diye esnek bağlar. */
export function moveLayersIntoRig(
  doc: KareDocument,
  ids: ReadonlySet<Id>,
  rigId: Id,
  bend: boolean,
): Command {
  return chainCommands(
    doc,
    "Put layers in bone layer",
    topLayers(doc, ids)
      .filter((id) => rigOf(doc, id)?.id !== rigId && canMoveLayer(doc, id, rigId, "into"))
      .flatMap((id) => [
        (d: KareDocument) => moveLayer(d, id, rigId, "into"),
        (d: KareDocument) => {
          const rig = rigOf(d, id);
          const layer = locateLayer(d.layers, id)?.layer;
          return bend && rig && rig.bones.length > 0 && canFlexiBind(layer)
            ? flexiBindLayer(d, id, null)
            : null;
        },
      ]),
  );
}

export function canMoveLayers(
  doc: KareDocument,
  ids: ReadonlySet<Id>,
  targetId: Id,
  position: DropPosition,
): boolean {
  const order = topLayers(doc, ids);
  return order.length > 0 && order.every((id) => canMoveLayer(doc, id, targetId, position));
}

/** Sürükleyip bırakılan katmanlar hedefin yanına, kendi sıralarıyla taşınır. */
export function moveLayers(
  doc: KareDocument,
  ids: ReadonlySet<Id>,
  targetId: Id,
  position: DropPosition,
  frame: number | null,
): Command {
  const order = topLayers(doc, ids).filter((id) => id !== targetId);
  const target = locateLayer(doc.layers, targetId)?.layer;
  const into = position === "into" && target !== undefined && isContainer(target);
  // "Üstüne" bırakınca en alttaki en son yerleşsin ki hedefe en yakın o olsun.
  const steps = position === "above" ? [...order].reverse() : order;
  return chainCommands(
    doc,
    "Move layers",
    steps.map((id) => (d) => moveLayerAt(d, id, targetId, into ? "into" : position, frame)),
  );
}
