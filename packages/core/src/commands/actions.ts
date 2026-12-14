import type { Command } from "../command";
import type {
  Action,
  ActionClip,
  ActionDriver,
  Animation,
  Bone,
  BoneLayer,
  Channel,
  KareDocument,
  Layer,
  StyleChannels,
} from "../document";
import { upsertKey } from "../animation";
import { createId } from "../ids";
import { EMPTY_ANIMATION } from "../document";
import type { Id } from "../ids";
import { isContainer } from "../layers";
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
  const clips = doc.clips?.filter((c) => c.actionId !== actionId);
  return patchDocument(doc, "Delete action", {
    actions: doc.actions.filter((a) => a.id !== actionId),
    // Aksiyonun klipleri de gider.
    ...(clips && clips.length !== doc.clips?.length ? { clips } : {}),
  });
}

/** Yeni klip: aksiyon `start` karesinden bir kez, kendi hızıyla. */
export function createClip(actionId: Id, start: number): ActionClip {
  return {
    id: createId("clip"),
    actionId,
    start: Math.max(0, Math.round(start)),
    repeat: 1,
    speed: 1,
  };
}

export function addClip(doc: KareDocument, clip: ActionClip): Command {
  requireAction(doc, clip.actionId);
  return patchDocument(doc, "Insert action clip", { clips: [...(doc.clips ?? []), clip] });
}

export type ClipPatch = Partial<Pick<ActionClip, "start" | "repeat" | "speed">>;

/** Başlangıç, tekrar ve hız; başlangıç ≥ 0 tam sayı, tekrar ≥ 1 tam sayı, hız > 0. */
export function updateClip(doc: KareDocument, clipId: Id, patch: ClipPatch): Command {
  if (!doc.clips?.some((c) => c.id === clipId)) throw new Error(`Clip not found: ${clipId}`);
  if (patch.start !== undefined && (patch.start < 0 || !Number.isInteger(patch.start))) {
    throw new Error(`Invalid clip start: ${patch.start}`);
  }
  if (patch.repeat !== undefined && (patch.repeat < 1 || !Number.isInteger(patch.repeat))) {
    throw new Error(`Invalid clip repeat: ${patch.repeat}`);
  }
  if (patch.speed !== undefined && !(patch.speed > 0)) {
    throw new Error(`Invalid clip speed: ${patch.speed}`);
  }
  return patchDocument(doc, "Edit action clip", {
    clips: (doc.clips ?? []).map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
  });
}

export function deleteClips(doc: KareDocument, clipIds: ReadonlySet<Id>): Command {
  return patchDocument(doc, "Delete action clip", {
    clips: (doc.clips ?? []).filter((c) => !clipIds.has(c.id)),
  });
}

/** Kanalın anahtarlarını `offset` karesine kaydırıp hedef kanala yazar (aynı karede üstüne). */
function mergeKeys<T>(
  target: Channel<T> | undefined,
  source: Channel<T> | undefined,
  offset: number,
): Channel<T> | undefined {
  if (!source || source.keys.length === 0) return target;
  let out = target;
  for (const key of source.keys) out = upsertKey(out, { ...key, frame: key.frame + offset });
  return out;
}

function mergeGroup<C>(
  target: Readonly<Record<Id, C>>,
  source: Readonly<Record<Id, C>> | undefined,
  merge: (a: C | undefined, b: C) => C,
): Record<Id, C> {
  const out: Record<Id, C> = { ...target };
  for (const [id, channels] of Object.entries(source ?? {})) out[id] = merge(out[id], channels);
  return out;
}

/** Özellik → kanal kaydını birleştirir (katman, kemik, stil kanalları). */
function mergeProperties<P extends string, T>(
  target: Readonly<Partial<Record<P, Channel<T>>>> | undefined,
  source: Readonly<Partial<Record<P, Channel<T>>>>,
  offset: number,
): Partial<Record<P, Channel<T>>> {
  const out: Partial<Record<P, Channel<T>>> = { ...target };
  for (const property of Object.keys(source) as P[]) {
    const merged = mergeKeys(out[property], source[property], offset);
    if (merged) out[property] = merged;
  }
  return out;
}

/**
 * Aksiyonun anahtarlarını ana animasyona kopyalar (Insert copy): `start` karesinden `repeat`
 * kez art arda. Kopyalanan anahtarlar aksiyondaki değerleriyle normal anahtarlardır; aksiyon
 * sonradan değişse de değişmez. Aynı karedeki ana anahtarların üstüne yazılır.
 */
export function insertActionCopy(
  doc: KareDocument,
  actionId: Id,
  start: number,
  repeat = 1,
): Command {
  const action = requireAction(doc, actionId);
  const source = action.animation;
  let animation: Animation = doc.animation;
  for (let r = 0; r < Math.max(1, Math.round(repeat)); r++) {
    const offset = Math.max(0, Math.round(start)) + r * action.duration;
    animation = {
      ...animation,
      layers: mergeGroup(animation.layers, source.layers, (a, b) => mergeProperties(a, b, offset)),
      bones: mergeGroup(animation.bones, source.bones, (a, b) => mergeProperties(a, b, offset)),
      points: mergeGroup(animation.points, source.points, (a, b) => mergeKeys(a, b, offset) ?? b),
      ...(source.shapes
        ? {
            // Stil kanalları renk ve sayı karışığıdır; anahtarlar türüne bakılmadan taşınır.
            shapes: mergeGroup(
              animation.shapes ?? {},
              source.shapes,
              (a, b) =>
                mergeProperties(
                  a as Partial<Record<string, Channel<string | number>>> | undefined,
                  b as Partial<Record<string, Channel<string | number>>>,
                  offset,
                ) as StyleChannels,
            ),
          }
        : {}),
    };
  }
  return patchDocument(doc, "Insert action copy", { animation });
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
    // Aksiyonun kareleri 0..süre; görünümün son karesi aksiyonun süresi (v2.27).
    meta: { ...doc.meta, duration: action.duration },
    animation: action.animation,
    actions: [],
    // Ses ve işaretçiler ana animasyona aittir; aksiyonda gösterilmez ve çalınmaz.
    audio: [],
    markers: [],
  };
}

/**
 * Görünümde yapılan değişikliği (`view`) dokümana yazan komut: kanallar aksiyona, süre
 * değişikliği aksiyonun uzunluğuna, katman ağacındaki değişiklikler (ör. yeni nokta)
 * dokümana gider. Ses, işaretçi ve diğer meta görünümden alınmaz.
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
  const duration = Math.max(1, view.meta.duration);
  return patchDocument(doc, label, {
    ...(view.layers !== doc.layers ? { layers: view.layers } : {}),
    actions: withAction(doc, actionId, (a) => ({ ...a, animation, duration })),
  });
}

/** Kemiğin bulunduğu kemik katmanı ve kemik (doküman genelinde arar). */
export function findBoneOwner(
  doc: KareDocument,
  boneId: Id,
): { layer: BoneLayer; bone: Bone } | null {
  const walk = (layers: readonly Layer[]): { layer: BoneLayer; bone: Bone } | null => {
    for (const layer of layers) {
      if (layer.type === "bone") {
        const bone = layer.bones.find((b) => b.id === boneId);
        if (bone) return { layer, bone };
      }
      if (isContainer(layer)) {
        const found = walk(layer.children);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(doc.layers);
}

/** Dokümandaki bütün kemikler, bulundukları kemik katmanıyla (ağaç sırasıyla). */
export function allBonesWithLayer(doc: KareDocument): { layer: BoneLayer; bone: Bone }[] {
  const out: { layer: BoneLayer; bone: Bone }[] = [];
  const walk = (layers: readonly Layer[]) => {
    for (const layer of layers) {
      if (layer.type === "bone") for (const bone of layer.bones) out.push({ layer, bone });
      if (isContainer(layer)) {
        walk(layer.children);
      }
    }
  };
  walk(doc.layers);
  return out;
}
