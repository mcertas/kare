import { describe, expect, it } from "vitest";
import { addScene, createDocument } from "@kare/core";
import { allScenesSequence } from "../src/export/exporter";
import { exportFrames } from "../src/export/frames";

describe("dışa aktarma kare aralığı", () => {
  it("aralık yoksa 1..süre (0. kurulum karesi dışarıda, v2.27)", () => {
    expect(exportFrames(4)).toEqual([1, 2, 3, 4]);
  });

  it("aralık dahil; sınırlara çekilir; ters aralık tek kareye iner", () => {
    expect(exportFrames(10, { from: 3, to: 5 })).toEqual([3, 4, 5]);
    // Aralık kurulum karesini (0) kapsayabilir: 0..10.
    expect(exportFrames(10, { from: -4, to: 99 })).toHaveLength(11);
    expect(exportFrames(10, { from: 7, to: 2 })).toEqual([7]);
    expect(exportFrames(10, { from: 2.6, to: 3.2 })).toEqual([3]);
  });
});

describe("bütün sahneler (v2.0)", () => {
  it("sahneler art arda; sesler sahnenin başlangıç karesine kayar", () => {
    const base = createDocument();
    const first = {
      ...base,
      meta: { ...base.meta, duration: 10 },
      audio: [{ id: "a1", name: "Intro", src: "data:,", startFrame: 2, volume: 1, muted: false }],
    };
    const two = addScene(first).command.apply(first);
    const second = {
      ...two,
      meta: { ...two.meta, duration: 5 },
      audio: [{ id: "a2", name: "Hit", src: "data:,", startFrame: 1, volume: 1, muted: false }],
    };
    const sequence = allScenesSequence(second);
    expect(sequence.entries).toHaveLength(15);
    expect(sequence.entries.map((e) => e.label)).toEqual([...Array(15).keys()]);
    // Her sahne 1..süre; ikinci sahnenin 1. karesi zincirin 10. yerinde.
    expect(sequence.entries[0]?.frame).toBe(1);
    expect(sequence.entries[10]?.frame).toBe(1);
    expect(sequence.entries[9]?.doc.meta.duration).toBe(10);
    expect(sequence.audio.map((t) => [t.id, t.startFrame])).toEqual([
      ["a1", 1],
      ["a2", 10],
    ]);
  });
});
