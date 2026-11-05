import { describe, expect, it } from "vitest";
import {
  actionView,
  addAction,
  addClip,
  clipEnd,
  clipFrame,
  commitActionView,
  createAction,
  createClip,
  createDocument,
  createVectorLayer,
  deleteAction,
  deleteClips,
  evaluate,
  insertActionCopy,
  setLayerValues,
  updateClip,
  type KareDocument,
} from "../src";

/** "Zıpla" aksiyonu (smart bone yok): 10 karede topu 100 yukarı kaldırıp indirir. */
function withAction(): KareDocument {
  const ball = { ...createVectorLayer("Ball"), id: "ball" };
  let doc: KareDocument = { ...createDocument(), layers: [ball] };
  doc = addAction(doc, { ...createAction("Hop", null, 10), id: "hop" }).apply(doc);
  let view = actionView(doc, "hop");
  view = setLayerValues(view, "ball", { y: -100 }, 5, "Hop", "linear").apply(view);
  view = setLayerValues(view, "ball", { y: 0 }, 10, "Hop", "linear").apply(view);
  return commitActionView(doc, "hop", view, "Hop").apply(doc);
}

const yAt = (doc: KareDocument, frame: number) =>
  evaluate(doc, frame).layers.find((l) => l.id === "ball")?.transform.y;
const shownY = (doc: KareDocument, frame: number) =>
  evaluate(doc, frame).layers.find((l) => l.id === "ball")?.matrix[5];

describe("aksiyon klipleri", () => {
  it("klip zamanı: tekrar ve hız; klip dışında yok", () => {
    const clip = { id: "c", actionId: "hop", start: 20, repeat: 2, speed: 2 };
    expect(clipFrame(clip, 10, 19)).toBeNull();
    expect(clipFrame(clip, 10, 20)).toBe(0);
    expect(clipFrame(clip, 10, 22)).toBe(4);
    expect(clipFrame(clip, 10, 25)).toBe(10);
    expect(clipFrame(clip, 10, 27)).toBe(4);
    expect(clipFrame(clip, 10, 30)).toBe(10);
    expect(clipFrame(clip, 10, 31)).toBeNull();
    expect(clipEnd(clip, 10)).toBe(30);
  });

  it("klip aksiyonu ana animasyonun üstüne ekler; aksiyon değişince klip de değişir", () => {
    const base = withAction();
    const command = addClip(base, { ...createClip("hop", 30), id: "c1" });
    let doc = command.apply(base);
    expect(shownY(doc, 29)).toBe(0);
    expect(shownY(doc, 35)).toBe(-100);
    expect(shownY(doc, 41)).toBe(0);
    // Katmanın kendi değeri (panelde görünen) değişmez.
    expect(yAt(doc, 35)).toBe(0);
    expect(command.revert(doc)).toEqual(base);

    doc = updateClip(doc, "c1", { repeat: 3 }).apply(doc);
    expect(shownY(doc, 55)).toBe(-100);
    expect(() => updateClip(doc, "c1", { repeat: 0 })).toThrow();
    expect(() => updateClip(doc, "c1", { speed: 0 })).toThrow();

    // Aksiyonu silmek kliplerini de siler.
    const deleted = deleteAction(doc, "hop").apply(doc);
    expect(deleted.clips).toEqual([]);
    expect(deleteClips(doc, new Set(["c1"])).apply(doc).clips).toEqual([]);
  });

  it("kopya olarak yerleştir: anahtarlar ana animasyona, tekrarlarla", () => {
    const base = withAction();
    const doc = insertActionCopy(base, "hop", 12, 2).apply(base);
    const frames = doc.animation.layers.ball?.y?.keys.map((k) => k.frame);
    expect(frames).toEqual([12, 17, 22, 27, 32]);
    expect(yAt(doc, 17)).toBe(-100);
    expect(yAt(doc, 27)).toBe(-100);
    expect(doc.clips).toBeUndefined();
  });
});
