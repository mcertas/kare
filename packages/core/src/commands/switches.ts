import { autoKey, withChannel } from "../animation";
import type { Command } from "../command";
import {
  centeredTransform,
  createVectorLayer,
  type KareDocument,
  type Layer,
  type SwitchLayer,
} from "../document";
import type { Id } from "../ids";
import { findLayer, insertLayer, isContainer, mapLayer } from "../layers";
import { activeSwitchChild, switchChildAt } from "../scene";
import { skinOwnerFor } from "../skins";
import type { ActionDriver } from "../document";
import { patchDocument } from "./animation";
import { copyLayer, pasteLayer } from "./clipboard";

/** Switch anahtarları karışmaz; her anahtar bir sonrakine kadar geçerlidir. */
const SWITCH_INTERPOLATION = "step";

function switchLayer(doc: KareDocument, id: Id): SwitchLayer {
  const layer = findLayer(doc, id);
  if (layer?.type !== "switch") throw new Error(`Switch layer not found: ${id}`);
  return layer;
}

/** Katmanın doğrudan üstündeki switch katmanı (katman bir switch'in alt katmanıysa). */
export function parentSwitch(doc: KareDocument, layerId: Id): SwitchLayer | null {
  const walk = (layers: readonly Layer[]): SwitchLayer | null => {
    for (const layer of layers) {
      if (!isContainer(layer)) continue;
      if (layer.type === "switch" && layer.children.some((c) => c.id === layerId)) return layer;
      const found = walk(layer.children);
      if (found) return found;
    }
    return null;
  };
  return walk(doc.layers);
}

/** Kanalsız durumda (kayıtlı değerlerle) görünen alt katman. */
function baseChild(layer: SwitchLayer, doc: KareDocument): Id | null {
  return activeSwitchChild(layer, { ...doc.animation, switches: {} }, 0);
}

/**
 * Switch'in `frame` karesinden itibaren `childId`'yi göstermesini otomatik anahtar kuralıyla
 * yazar. `base`, kanal açılırken 0. kareye yazılacak (o ana kadar görünen) alt katman.
 */
function withSwitchChild(
  doc: KareDocument,
  switchId: Id,
  childId: Id,
  frame: number,
  base: Id,
): Pick<KareDocument, "layers" | "animation"> {
  const keyed = autoKey(
    doc.animation.switches[switchId],
    base,
    frame,
    childId,
    SWITCH_INTERPOLATION,
  );
  if (keyed) {
    return {
      layers: doc.layers,
      animation: withChannel(doc.animation, { kind: "switch", layerId: switchId }, keyed),
    };
  }
  return {
    layers: mapLayer(doc.layers, switchId, (l) =>
      l.type === "switch" ? { ...l, current: childId } : l,
    ),
    animation: doc.animation,
  };
}

/** `frame` karesinden itibaren switch'te `childId` alt katmanı görünsün. */
export function setSwitchChild(
  doc: KareDocument,
  switchId: Id,
  childId: Id,
  frame: number,
): Command {
  const layer = switchLayer(doc, switchId);
  if (!layer.children.some((c) => c.id === childId)) {
    throw new Error(`Layer ${childId} is not inside switch ${switchId}`);
  }
  const base = baseChild(layer, doc) ?? childId;
  return patchDocument(doc, "Switch layer", withSwitchChild(doc, switchId, childId, frame, base));
}

/**
 * Kare kare çizim: switch katmanına yeni bir vektör çizimi ekler ve `frame` karesinden
 * itibaren onu gösterir. `copyCurrent` ise o karede görünen çizimin kopyasıyla başlar (bir
 * önceki çizimin üzerinden gitmek için). Yeni katmanın kimliğini de döndürür.
 */
export function addDrawingAtFrame(
  doc: KareDocument,
  switchId: Id,
  frame: number,
  { copyCurrent = false }: { copyCurrent?: boolean } = {},
): { command: Command; layerId: Id } {
  const layer = switchLayer(doc, switchId);
  // Zaman çizelgesi kareleri 0'dan sayar; ad da aynı numarayı taşır (v2.16).
  const name = `Frame ${frame}`;
  // Görünen çizim (kemik sürücüsü ve kostüm dahil): Duplicate onu kopyalar.
  const visibleId = switchChildAt(doc, layer, frame);
  const clip = copyCurrent && visibleId ? copyLayer(doc, visibleId) : null;
  const end = layer.children.length;

  let next: KareDocument;
  let layerId: Id;
  if (clip) {
    const pasted = pasteLayer(doc, clip, switchId, end);
    layerId = pasted.layerId;
    const applied = pasted.command.apply(doc);
    next = { ...applied, layers: mapLayer(applied.layers, layerId, (l) => ({ ...l, name })) };
  } else {
    // Yeni çizim kardeşleriyle aynı dönüşümle başlar ki üst üste otursunlar.
    const transform = layer.children.at(-1)?.transform ?? centeredTransform(doc.meta);
    const drawing = { ...createVectorLayer(name), transform };
    layerId = drawing.id;
    next = { ...doc, layers: insertLayer(doc.layers, switchId, end, drawing) };
  }
  const label = copyCurrent ? "Duplicate drawing" : "New drawing";
  // Switch'i bir kostüm yönetiyorsa (v2.12) yeni çizim anahtar değil kostümün seçimi olur;
  // yoksa kostüm onu gizlerdi.
  const owner = skinOwnerFor(doc, switchId);
  if (owner) {
    const layers = mapLayer(next.layers, owner.layer.id, (l) =>
      (l.type === "group" || l.type === "bone") && l.skins
        ? {
            ...l,
            skins: l.skins.map((s) =>
              s.id === owner.skin.id ? { ...s, choices: { ...s.choices, [switchId]: layerId } } : s,
            ),
          }
        : l,
    );
    return { command: patchDocument(doc, label, { layers, animation: next.animation }), layerId };
  }
  // Kanal açılırsa 0. kareye, çizim eklenmeden önce görünen alt katman yazılır.
  const base = baseChild(layer, doc) ?? layerId;
  return {
    command: patchDocument(doc, label, withSwitchChild(next, switchId, layerId, frame, base)),
    layerId,
  };
}

/** Switch'i kemikle sürer (`null`: kanala ve elle seçime döner). */
export function setSwitchDriver(
  doc: KareDocument,
  layerId: Id,
  driver: ActionDriver | null,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "switch") throw new Error(`Switch layer not found: ${layerId}`);
  return patchDocument(doc, driver ? "Drive switch by bone" : "Stop driving switch", {
    layers: mapLayer(doc.layers, layerId, (l) => {
      if (l.type !== "switch") return l;
      const { driver: _old, ...rest } = l;
      void _old;
      return driver ? { ...rest, driver } : rest;
    }),
  });
}
