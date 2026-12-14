import { describe, expect, it } from "vitest";
import {
  createDocument,
  createMarker,
  gameClips,
  gameEvents,
  updateMarker,
  type KareDocument,
  type Marker,
} from "../src";

// Oyun çıktısı: işaretçilerden klipler ve olaylar (v2.14).

function doc(markers: Marker[]): KareDocument {
  return { ...createDocument({ duration: 60 }), markers };
}

const clip = (frame: number, label: string, loop = true, next?: string): Marker => ({
  ...createMarker(frame, label),
  game: { kind: "clip", loop, ...(next ? { next } : {}) },
});

describe("oyun klipleri ve olayları", () => {
  it("klip bir sonraki klip işaretçisine, sonuncusu sona kadar sürer", () => {
    const d = doc([clip(30, "jump", false, "idle"), clip(0, "idle"), createMarker(10, "AI")]);
    expect(gameClips(d)).toEqual([
      { name: "idle", from: 0, to: 29, loop: true, next: null },
      // Son klip son kareye (süre, v2.27) kadar.
      { name: "jump", from: 30, to: 60, loop: false, next: "idle" },
    ]);
  });

  it("adsız kliplere ad verilir, aynı adlar ayrılır, olmayan sonraki klip atılır", () => {
    const d = doc([clip(0, ""), clip(10, "run"), clip(20, "run", true, "fly"), clip(20, "dup")]);
    expect(gameClips(d).map((c) => [c.name, c.from, c.to, c.next])).toEqual([
      ["clip 1", 0, 9, null],
      ["run", 10, 19, null],
      ["run-2", 20, 60, null],
    ]);
  });

  it("olaylar kare sırasıyla; adsız olay 'event'; dokümanın dışındakiler atılır", () => {
    const step = { ...createMarker(12, "footstep", "left"), game: { kind: "event" as const } };
    const blank = { ...createMarker(3, " "), game: { kind: "event" as const } };
    const outside = { ...createMarker(80, "late"), game: { kind: "event" as const } };
    expect(gameEvents(doc([step, blank, outside]))).toEqual([
      { frame: 3, name: "event", data: "" },
      { frame: 12, name: "footstep", data: "left" },
    ]);
  });

  it("updateMarker rolü ekler, korur ve kaldırır", () => {
    const marker = createMarker(5, "walk");
    let d = doc([marker]);
    d = updateMarker(d, marker.id, { game: { kind: "clip", loop: true } }).apply(d);
    expect(d.markers[0]?.game).toEqual({ kind: "clip", loop: true });
    d = updateMarker(d, marker.id, { label: "run" }).apply(d);
    expect(d.markers[0]?.game).toEqual({ kind: "clip", loop: true });
    d = updateMarker(d, marker.id, { game: null }).apply(d);
    expect(d.markers[0]).not.toHaveProperty("game");
  });
});
