import { describe, expect, it } from "vitest";
import {
  activeSceneId,
  addScene,
  allSceneDocuments,
  createDocument,
  deleteScene,
  duplicateScene,
  flattenLayers,
  layerPointIds,
  MAIN_SCENE_ID,
  moveScene,
  renameScene,
  sceneList,
  switchScene,
  type KareDocument,
} from "../src";
import { shape } from "./fixtures";

function doc(): KareDocument {
  const base = createDocument();
  const layer = base.layers[0];
  if (layer?.type !== "vector") throw new Error("katman yok");
  const drawn = {
    ...layer,
    shapes: [
      shape(
        "s",
        [
          [0, 0],
          [10, 0],
        ],
        false,
      ),
    ],
  };
  const keys = [
    { frame: 0, value: { x: 0, y: 0 }, interpolation: "linear" },
    { frame: 5, value: { x: 5, y: 5 }, interpolation: "linear" },
  ];
  return {
    ...base,
    meta: { ...base.meta, duration: 30 },
    layers: [drawn],
    animation: { ...base.animation, points: { "s.p0": { keys } } },
    markers: [{ id: "mk", frame: 3, label: "Hit", note: "" }],
  };
}

/** Dokümandaki (bütün sahnelerdeki) kimlikler tekil mi? */
function allIds(d: KareDocument): string[] {
  return allSceneDocuments(d).flatMap((s) =>
    flattenLayers(s.layers).flatMap(({ layer }) => [layer.id, ...layerPointIds(layer)]),
  );
}

describe("sahneler (v2.0)", () => {
  it("tek sahneli doküman: liste alanı yok, etkin sahne Scene 1", () => {
    const d = doc();
    expect(d.scenes).toBeUndefined();
    expect(sceneList(d)).toEqual([{ id: MAIN_SCENE_ID, name: "Scene 1" }]);
    expect(activeSceneId(d)).toBe(MAIN_SCENE_ID);
  });

  it("yeni sahne boş başlar ve ona geçilir; geri dönünce ilk sahne aynen gelir", () => {
    const d = doc();
    const { command, sceneId } = addScene(d);
    const next = command.apply(d);
    expect(sceneList(next).map((s) => s.name)).toEqual(["Scene 1", "Scene 2"]);
    expect(activeSceneId(next)).toBe(sceneId);
    expect(next.layers).toHaveLength(1);
    expect(next.markers).toEqual([]);
    expect(next.meta.duration).toBe(30);
    const first = sceneList(next)[0]?.id as string;
    const back = switchScene(next, first).apply(next);
    expect(back.layers).toEqual(d.layers);
    expect(back.animation).toEqual(d.animation);
    expect(back.markers).toEqual(d.markers);
    expect(command.revert(next)).toEqual(d);
  });

  it("sahnenin süresi kendine ait", () => {
    const d = doc();
    const { command } = addScene(d);
    const two = command.apply(d);
    const shorter = { ...two, meta: { ...two.meta, duration: 12 } };
    const first = sceneList(shorter)[0]?.id as string;
    const one = switchScene(shorter, first).apply(shorter);
    expect(one.meta.duration).toBe(30);
    expect(allSceneDocuments(one).map((s) => s.meta.duration)).toEqual([30, 12]);
  });

  it("çoğaltılan sahne yeni kimliklerle kopyalanır, kanallar ve işaretçiler de", () => {
    const d = doc();
    const { command } = duplicateScene(d);
    const next = command.apply(d);
    expect(sceneList(next).map((s) => s.name)).toEqual(["Scene 1", "Scene 1 copy"]);
    const ids = allIds(next);
    expect(new Set(ids).size).toBe(ids.length);
    const layer = next.layers[0];
    const pointId = layer ? layerPointIds(layer)[0] : undefined;
    expect(pointId).not.toBe("s.p0");
    expect(next.animation.points[pointId as string]?.keys).toHaveLength(2);
    expect(next.markers[0]?.label).toBe("Hit");
    expect(next.markers[0]?.id).not.toBe("mk");
  });

  it("yeniden adlandırma, sıralama ve silme", () => {
    const d = doc();
    const renamed = renameScene(d, MAIN_SCENE_ID, "Intro").apply(d);
    expect(sceneList(renamed)[0]?.name).toBe("Intro");
    const { command, sceneId } = addScene(renamed);
    const two = command.apply(renamed);
    const moved = moveScene(two, sceneId, -1).apply(two);
    expect(sceneList(moved).map((s) => s.name)).toEqual(["Scene 2", "Intro"]);
    // Etkin sahne silinince komşusuna geçilir; tek sahne kalınca liste kalkar.
    const gone = deleteScene(moved, sceneId).apply(moved);
    expect(gone.scenes).toBeUndefined();
    expect(gone.layers).toEqual(d.layers);
    expect(() => deleteScene(gone, MAIN_SCENE_ID)).toThrow();
  });
});
