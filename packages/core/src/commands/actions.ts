import type { Command } from "../command";
import type { Action, ActionDriver, KareDocument } from "../document";
import { EMPTY_ANIMATION } from "../document";
import type { Id } from "../ids";
import { patchDocument } from "./animation";

export function findAction(doc: KareDocument, actionId: Id): Action | undefined {
  return doc.actions.find((a) => a.id === actionId);
}

function requireAction(doc: KareDocument, actionId: Id): Action {
  const action = findAction(doc, actionId);
  if (!action) throw new Error(`Action not found: ${actionId}`);
  return action;
}

function withAction(doc: KareDocument, actionId: Id, update: (a: Action) => Action) {
  return doc.actions.map((a) => (a.id === actionId ? update(a) : a));
}

export function addAction(doc: KareDocument, action: Action): Command {
  return patchDocument(doc, "Add action", { actions: [...doc.actions, action] });
}

export type ActionPatch = Partial<Pick<Action, "name" | "duration" | "driver">>;

/** Ad, uzunluk ve sürücü kemiği değiştirir. Uzunluk en az 1 karedir. */
export function updateAction(
  doc: KareDocument,
  actionId: Id,
  patch: ActionPatch,
  label = "Edit action",
): Command {
  requireAction(doc, actionId);
  if (patch.duration !== undefined && (patch.duration < 1 || !Number.isInteger(patch.duration))) {
    throw new Error(`Invalid action length: ${patch.duration}`);
  }
  return patchDocument(doc, label, {
    actions: withAction(doc, actionId, (a) => ({ ...a, ...patch })),
  });
}

export function deleteAction(doc: KareDocument, actionId: Id): Command {
  requireAction(doc, actionId);
  return patchDocument(doc, "Delete action", {
    actions: doc.actions.filter((a) => a.id !== actionId),
  });
}

/** Sürücüyü `boneId` kemiğine bağlar: açısı `from`'dan `to`'ya giderken aksiyon oynar. */
export function setActionDriver(
  doc: KareDocument,
  actionId: Id,
  driver: ActionDriver | null,
): Command {
  return updateAction(doc, actionId, { driver }, driver ? "Set smart bone" : "Remove smart bone");
}

/**
 * Aksiyonu düzenlemek için dokümanın görünümü: animasyon yerine aksiyonun kanalları, süre
 * aksiyonun uzunluğu, aksiyon listesi boş (aksiyon kendi içinde başka aksiyon uygulamaz).
 * Mevcut komutlar bu görünüm üzerinde çalışır; sonucu `commitActionView` dokümana yazar.
 */
export function actionView(doc: KareDocument, actionId: Id): KareDocument {
  const action = requireAction(doc, actionId);
  return {
    ...doc,
    meta: { ...doc.meta, duration: action.duration + 1 },
    animation: action.animation,
    actions: [],
  };
}

/**
 * Görünümde yapılan değişikliği (`view`) dokümana yazan komut: kanallar aksiyona, katman
 * ağacındaki değişiklikler (ör. yeni nokta) dokümana gider. Ses, işaretçi ve meta
 * görünümden alınmaz.
 */
export function commitActionView(
  doc: KareDocument,
  actionId: Id,
  view: KareDocument,
  label: string,
): Command {
  requireAction(doc, actionId);
  // Switch kanalları aksiyonda kullanılmaz.
  const animation = { ...view.animation, switches: EMPTY_ANIMATION.switches };
  return patchDocument(doc, label, {
    ...(view.layers !== doc.layers ? { layers: view.layers } : {}),
    actions: withAction(doc, actionId, (a) => ({ ...a, animation })),
  });
}
