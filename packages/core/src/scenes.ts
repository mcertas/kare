import type { Command } from "./command";
import {
  centeredTransform,
  createVectorLayer,
  EMPTY_ANIMATION,
  type AudioTrack,
  type KareDocument,
  type Scene,
  type SceneContent,
} from "./document";
import { createId, type Id } from "./ids";
import { flattenLayers, layerPointIds } from "./layers";
import { FIRST_FRAME, playedFrameCount } from "./frames";

// Birden çok sahne (v2.0, ADR 0045). Etkin sahne dokümanın üst düzeyindedir (katmanlar,
// animasyon, ses, işaretçiler, aksiyonlar, klipler, düzenler, kamera, süre); böylece editör,
// değerlendirme ve dışa aktarma eskisi gibi çalışır. Diğer sahneler `scenes` listesinde kendi
// içerikleriyle bekler. Sayfa boyutu, FPS, fırçalar, dokular ve semboller bütün sahnelerde ortaktır.

/** Sahne listesi; tek sahneli dokümanda (alan yoksa) etkin sahne "Scene 1". */
export function sceneList(doc: KareDocument): readonly Scene[] {
  return doc.scenes ?? [{ id: MAIN_SCENE_ID, name: "Scene 1" }];
}

/** Tek sahneli dokümanın etkin sahnesinin kimliği (sahne listesi oluşana kadar). */
export const MAIN_SCENE_ID = "scene-main";

/** Etkin sahnenin kimliği: listede içeriği olmayan sahne. */
export function activeSceneId(doc: KareDocument): Id {
  return sceneList(doc).find((s) => !s.content)?.id ?? MAIN_SCENE_ID;
}

/** Etkin sahnenin içeriği (dokümanın üst düzeyinden). */
export function currentSceneContent(doc: KareDocument): SceneContent {
  return {
    duration: doc.meta.duration,
    layers: doc.layers,
    animation: doc.animation,
    audio: doc.audio,
    markers: doc.markers,
    actions: doc.actions,
    ...(doc.clips ? { clips: doc.clips } : {}),
    ...(doc.comps ? { comps: doc.comps } : {}),
    ...(doc.camera ? { camera: doc.camera } : {}),
    ...(doc.perspective ? { perspective: doc.perspective } : {}),
  };
}

/** İçeriği dokümanın üst düzeyine koyar (sahne listesine dokunmaz). */
function withContent(doc: KareDocument, content: SceneContent): KareDocument {
  const { clips: _c, comps: _o, camera: _a, perspective: _p, ...rest } = doc;
  void _c;
  void _o;
  void _a;
  void _p;
  return {
    ...rest,
    meta: { ...doc.meta, duration: content.duration },
    layers: content.layers,
    animation: content.animation,
    audio: content.audio,
    markers: content.markers,
    actions: content.actions,
    ...(content.clips ? { clips: content.clips } : {}),
    ...(content.comps ? { comps: content.comps } : {}),
    ...(content.camera ? { camera: content.camera } : {}),
    ...(content.perspective ? { perspective: content.perspective } : {}),
  };
}

/** Sahnenin dokümanı: o sahne etkinmiş gibi (dışa aktarma için; komut değil). */
export function sceneDocument(doc: KareDocument, sceneId: Id): KareDocument {
  const scene = sceneList(doc).find((s) => s.id === sceneId);
  if (!scene) throw new Error(`Scene not found: ${sceneId}`);
  if (!scene.content) return doc;
  const active = activeSceneId(doc);
  const content = currentSceneContent(doc);
  return {
    ...withContent(doc, scene.content),
    scenes: sceneList(doc).map((s) =>
      s.id === sceneId
        ? { id: s.id, name: s.name }
        : s.id === active
          ? { id: s.id, name: s.name, content }
          : s,
    ),
  };
}

/** Sahne listesini değiştiren komut; dokümanın tamamını değiştirebilir (sahne geçişi). */
function replaceDocument(doc: KareDocument, label: string, next: KareDocument): Command {
  return { label, apply: () => next, revert: () => doc };
}

/** Başka bir sahneye geçer: etkin sahne listeye, seçilen sahne üst düzeye taşınır. */
export function switchScene(doc: KareDocument, sceneId: Id): Command {
  if (sceneId === activeSceneId(doc)) return replaceDocument(doc, "Switch scene", doc);
  return replaceDocument(doc, "Switch scene", sceneDocument(doc, sceneId));
}

/** Boş sahne: sayfanın ortasında boş bir vektör katmanı. */
function emptyContent(doc: KareDocument): SceneContent {
  return {
    duration: doc.meta.duration,
    layers: [{ ...createVectorLayer("Layer 1"), transform: centeredTransform(doc.meta) }],
    animation: EMPTY_ANIMATION,
    audio: [],
    markers: [],
    actions: [],
  };
}

/** Sahne listesi (tek sahneli dokümanda ilk kez oluşturulur). */
function scenesOf(doc: KareDocument): readonly Scene[] {
  return doc.scenes ?? [{ id: createId("scn"), name: "Scene 1" }];
}

/** Yeni sahneyi etkin sahnenin ardına ekleyip ona geçer. */
function insertAfterActive(
  doc: KareDocument,
  label: string,
  name: string,
  content: SceneContent,
): { command: Command; sceneId: Id } {
  const scenes = scenesOf(doc);
  const index = scenes.findIndex((s) => !s.content);
  const scene: Scene = { id: createId("scn"), name, content };
  const list = [...scenes.slice(0, index + 1), scene, ...scenes.slice(index + 1)];
  const next = sceneDocument({ ...doc, scenes: list }, scene.id);
  return { command: replaceDocument(doc, label, next), sceneId: scene.id };
}

/** Bir sonraki boş sahne adı ("Scene 2", "Scene 3"...). */
function nextSceneName(doc: KareDocument): string {
  const names = new Set(sceneList(doc).map((s) => s.name));
  let n = sceneList(doc).length + 1;
  while (names.has(`Scene ${n}`)) n++;
  return `Scene ${n}`;
}

/** Etkin sahnenin ardına boş bir sahne ekler ve ona geçer. */
export function addScene(doc: KareDocument, name = nextSceneName(doc)) {
  return insertAfterActive(doc, "Add scene", name, emptyContent(doc));
}

/** İçerikteki kimlikler: katman, şekil, kontur, nokta, kemik, çizim, poz, aksiyon, klip... */
function contentIds(content: SceneContent): Set<Id> {
  const ids = new Set<Id>();
  for (const { layer } of flattenLayers(content.layers)) {
    ids.add(layer.id);
    for (const p of layerPointIds(layer)) ids.add(p);
    if (layer.type === "vector") {
      for (const s of layer.shapes) {
        ids.add(s.id);
        for (const c of s.contours) ids.add(c.id);
      }
    }
    if (layer.type === "bone") {
      for (const b of layer.bones) ids.add(b.id);
      for (const p of layer.poses ?? []) ids.add(p.id);
    }
  }
  for (const list of [
    content.audio,
    content.markers,
    content.actions,
    content.clips ?? [],
    content.comps ?? [],
  ]) {
    for (const item of list) ids.add(item.id);
  }
  return ids;
}

/**
 * İçeriği yeni kimliklerle kopyalar: içerikte tanımlanan her kimlik, geçtiği her yerde (değer ya
 * da kayıt anahtarı olarak) yenisiyle değişir. Sembol kimlikleri ortak olduğu için değişmez.
 */
export function copySceneContent(content: SceneContent): SceneContent {
  const map = new Map<Id, Id>();
  for (const id of contentIds(content)) map.set(id, createId(id.split("_")[0] || "id"));
  const json = JSON.stringify(content).replace(/"((?:[^"\\]|\\.)*)"/g, (whole, inner: string) => {
    const next = map.get(inner);
    return next ? `"${next}"` : whole;
  });
  return JSON.parse(json) as SceneContent;
}

/** Etkin sahnenin kopyasını ardına ekler ve ona geçer. */
export function duplicateScene(doc: KareDocument) {
  const active = sceneList(doc).find((s) => !s.content);
  return insertAfterActive(
    doc,
    "Duplicate scene",
    `${active?.name ?? "Scene"} copy`,
    copySceneContent(currentSceneContent(doc)),
  );
}

export function renameScene(doc: KareDocument, sceneId: Id, name: string): Command {
  const scenes = scenesOf(doc);
  // Tek sahneli dokümanda listedeki tek sahne etkin sahnedir.
  const target = doc.scenes ? sceneId : (scenes[0]?.id ?? sceneId);
  if (!scenes.some((s) => s.id === target)) throw new Error(`Scene not found: ${sceneId}`);
  return replaceDocument(doc, "Rename scene", {
    ...doc,
    scenes: scenes.map((s) => (s.id === target ? { ...s, name } : s)),
  });
}

/**
 * Sahneyi siler. Etkin sahne silinirse komşusuna geçilir. Son sahne silinemez; tek sahne kalınca
 * sahne listesi kalkar (tek sahneli doküman).
 */
export function deleteScene(doc: KareDocument, sceneId: Id): Command {
  const scenes = sceneList(doc);
  const index = scenes.findIndex((s) => s.id === sceneId);
  if (index === -1) throw new Error(`Scene not found: ${sceneId}`);
  if (scenes.length <= 1) throw new Error("A project needs at least one scene");
  let base = doc;
  if (!scenes[index]?.content) {
    const neighbour = scenes[index + 1] ?? scenes[index - 1];
    if (neighbour) base = sceneDocument(doc, neighbour.id);
  }
  const rest = sceneList(base).filter((s) => s.id !== sceneId);
  const next: KareDocument =
    rest.length > 1
      ? { ...base, scenes: rest }
      : (() => {
          const { scenes: _s, ...single } = base;
          void _s;
          return single;
        })();
  return replaceDocument(doc, "Delete scene", next);
}

/** Sahneyi listede `delta` kadar kaydırır (−1 yukarı, +1 aşağı). */
export function moveScene(doc: KareDocument, sceneId: Id, delta: number): Command {
  const scenes = [...sceneList(doc)];
  const index = scenes.findIndex((s) => s.id === sceneId);
  const target = index + delta;
  const scene = scenes[index];
  if (!scene || target < 0 || target >= scenes.length || !doc.scenes) {
    return replaceDocument(doc, "Move scene", doc);
  }
  scenes.splice(index, 1);
  scenes.splice(target, 0, scene);
  return replaceDocument(doc, "Move scene", { ...doc, scenes });
}

/** Bütün sahnelerin dokümanları, listedeki sırayla (dışa aktarma ve oynatma için). */
export function allSceneDocuments(doc: KareDocument): KareDocument[] {
  return sceneList(doc).map((s) => sceneDocument(doc, s.id));
}

/** Sahneler zinciri (v2.0.1): bir sahnenin dokümanı, adı ve zincirdeki ilk karesi. */
export interface TimelineScene {
  readonly id: Id;
  readonly name: string;
  readonly doc: KareDocument;
  /** Sahnenin 1. karesinin zincirdeki yeri (önceki sahnelerin oynatılan kareleri toplamı). */
  readonly start: number;
}

/** Bütün sahneler art arda: oynatıcı ve "All scenes" dışa aktarması bunu kullanır. */
export interface SceneTimeline {
  readonly scenes: readonly TimelineScene[];
  /** Toplam oynatılan kare sayısı (her sahnenin 1..süre kareleri; kurulum kareleri yok). */
  readonly duration: number;
  /** Bütün sahnelerin sesleri, her biri kendi sahnesinin başlangıcına kaydırılmış. */
  readonly audio: readonly AudioTrack[];
}

export function sceneTimeline(doc: KareDocument): SceneTimeline {
  const scenes: TimelineScene[] = [];
  const audio: AudioTrack[] = [];
  let start = 0;
  for (const scene of sceneList(doc)) {
    const sceneDoc = sceneDocument(doc, scene.id);
    scenes.push({ id: scene.id, name: scene.name, doc: sceneDoc, start });
    for (const track of sceneDoc.audio) {
      // Sahnenin 1. karesi zincirde `start`'tır.
      audio.push({ ...track, startFrame: track.startFrame - FIRST_FRAME + start });
    }
    start += playedFrameCount(sceneDoc.meta);
  }
  return { scenes, duration: start, audio };
}

/**
 * Zincirdeki kare hangi sahnenin kaçıncı karesi? Sınırların dışındaki kare ilk ya da son sahneye
 * çekilir.
 */
export function locateSceneFrame(
  timeline: SceneTimeline,
  frame: number,
): { readonly scene: TimelineScene; readonly frame: number } {
  const clamped = Math.max(0, Math.min(timeline.duration - 1, frame));
  let found = timeline.scenes[0] as TimelineScene;
  for (const scene of timeline.scenes) {
    if (scene.start <= clamped) found = scene;
    else break;
  }
  // Zincirde kurulum kareleri yok: sahnenin karesi 1'den başlar.
  return { scene: found, frame: clamped - found.start + FIRST_FRAME };
}
