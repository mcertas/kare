import { describe, expect, it } from "vitest";
import {
  addAudioTrack,
  addMarker,
  createAudioTrack,
  createDocument,
  createMarker,
  createSwitchLayer,
  createVectorLayer,
  deleteAudioTrack,
  deleteMarker,
  evaluate,
  keySwitchFromMarkers,
  sortedMarkers,
  updateAudioTrack,
  updateMarker,
  type KareDocument,
} from "../src";

describe("ses izleri", () => {
  it("eklenir, düzenlenir, silinir; geri alınabilir; başlangıç 0'dan önce olamaz", () => {
    const doc = createDocument();
    const track = createAudioTrack("ses.mp3", "data:audio/mpeg;base64,AA==");
    const add = addAudioTrack(doc, track);
    let d = add.apply(doc);
    expect(d.audio).toEqual([track]);
    expect(add.revert(d)).toEqual(doc);
    d = updateAudioTrack(d, track.id, { startFrame: -5, volume: 0.5 }).apply(d);
    expect(d.audio[0]).toMatchObject({ startFrame: 0, volume: 0.5 });
    expect(deleteAudioTrack(d, track.id).apply(d).audio).toEqual([]);
  });
});

describe("işaretçiler", () => {
  it("kareye yuvarlanır, sıralanır, düzenlenir ve silinir", () => {
    let doc = createDocument();
    const late = createMarker(20.4, "O");
    const early = createMarker(3, "AI", "merhaba");
    doc = addMarker(doc, late).apply(doc);
    doc = addMarker(doc, early).apply(doc);
    expect(sortedMarkers(doc).map((m) => [m.frame, m.label])).toEqual([
      [3, "AI"],
      [20, "O"],
    ]);
    doc = updateMarker(doc, late.id, { frame: 1, note: "baş" }).apply(doc);
    expect(sortedMarkers(doc)[0]).toMatchObject({ frame: 1, label: "O", note: "baş" });
    expect(
      deleteMarker(doc, early.id)
        .apply(doc)
        .markers.map((m) => m.id),
    ).toEqual([late.id]);
  });
});

describe("işaretçilerden ağız senkronu", () => {
  function mouthWithMarkers(): KareDocument {
    const children = ["rest", "AI", "O", "MBP"].map((name) => ({
      ...createVectorLayer(name),
      id: name.toLowerCase(),
    }));
    let doc: KareDocument = {
      ...createDocument(),
      layers: [{ ...createSwitchLayer("Ağız", children), id: "agiz", current: "rest" }],
    };
    for (const [frame, label] of [
      [12, "o"],
      [4, "AI "],
      [8, "hmm"],
      [16, "mbp"],
    ] as const) {
      doc = addMarker(doc, createMarker(frame, label)).apply(doc);
    }
    return doc;
  }

  const visibleAt = (doc: KareDocument, frame: number) =>
    evaluate(doc, frame).layers.find((l) => l.visible && l.parentId === "agiz")?.id;

  it("adı eşleşen işaretçilere anahtar koyar; eşleşmeyenleri atlar; öncesi değişmez", () => {
    const doc = mouthWithMarkers();
    const { command, count } = keySwitchFromMarkers(doc, "agiz");
    const d = command.apply(doc);
    expect(count).toBe(3);
    expect(d.animation.switches["agiz"]?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "rest"],
      [4, "ai"],
      [12, "o"],
      [16, "mbp"],
    ]);
    expect(visibleAt(d, 2)).toBe("rest");
    expect(visibleAt(d, 9)).toBe("ai");
    expect(visibleAt(d, 20)).toBe("mbp");
    expect(command.revert(d)).toEqual(doc);
  });

  it("eşleşen işaretçi yoksa hiçbir şey değişmez", () => {
    const doc = { ...mouthWithMarkers(), markers: [createMarker(5, "xyz")] };
    const { command, count } = keySwitchFromMarkers(doc, "agiz");
    expect(count).toBe(0);
    expect(command.apply(doc).animation).toBe(doc.animation);
  });
});
