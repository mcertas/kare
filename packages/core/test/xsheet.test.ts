import { describe, expect, it } from "vitest";
import {
  createAudioTrack,
  createDocument,
  createGroupLayer,
  createMarker,
  createSwitchLayer,
  createVectorLayer,
  exposureSheet,
  setLayerTiming,
  setLayerValues,
  type ExposureCell,
  type KareDocument,
} from "../src";

// Pozlama tablosu (X-sheet, v2.23).

/** Ağız (switch: A, B, C) ve bir grubun içinde anahtarlı kol; arka plan anahtarsız. */
function scene(): KareDocument {
  const mouth = {
    ...createSwitchLayer("Mouth", [
      { ...createVectorLayer("A"), id: "a" },
      { ...createVectorLayer("B"), id: "b" },
      { ...createVectorLayer("C"), id: "c" },
    ]),
    id: "mouth",
  };
  const arm = { ...createVectorLayer("Arm"), id: "arm" };
  const body = { ...createGroupLayer("Body", [arm]), id: "body" };
  const background = { ...createVectorLayer("Background"), id: "bg" };
  const base = createDocument();
  let doc: KareDocument = {
    ...base,
    meta: { ...base.meta, duration: 8 },
    layers: [background, body, mouth],
    animation: {
      ...base.animation,
      switches: {
        mouth: {
          keys: [
            { frame: 0, value: "a", interpolation: "step" },
            { frame: 3, value: "b", interpolation: "step" },
            { frame: 5, value: "a", interpolation: "step" },
          ],
        },
      },
    },
    markers: [createMarker(3, "Hello", "say it loud")],
    audio: [createAudioTrack("Voice", "data:audio/wav;base64,", { startFrame: 2 })],
  };
  doc = setLayerValues(doc, "arm", { rotation: 20 }, 4).apply(doc);
  return doc;
}

const text = (cells: readonly ExposureCell[]) =>
  cells
    .map((c) =>
      c.kind === "drawing" ? c.name : c.kind === "hold" ? "|" : c.kind === "key" ? "◆" : ".",
    )
    .join(" ");

describe("pozlama tablosu", () => {
  it("sütunlar katman panelindeki sırayla; anahtarsız katman sütun olmaz", () => {
    const sheet = exposureSheet(scene());
    expect(sheet.columns.map((c) => [c.name, c.kind, c.depth])).toEqual([
      ["Mouth", "drawings", 0],
      ["Arm", "keys", 1],
    ]);
    // 0. kare (kurulum) ve 1..8 (v2.27).
    expect(sheet.frames).toBe(9);
  });

  it("çizim yalnızca değiştiği karede yazılır, sonrası tutma", () => {
    const [mouth, arm] = exposureSheet(scene()).columns;
    expect(text(mouth?.cells ?? [])).toBe("A | | B | A | | |");
    expect(text(arm?.cells ?? [])).toBe("◆ . . . ◆ . . . .");
  });

  it("işaretçiler Action, sesler Sound sütununda", () => {
    const sheet = exposureSheet(scene());
    expect(sheet.action[3]).toBe("Hello: say it loud");
    expect(sheet.sound[2]).toBe("Voice");
    expect(sheet.action[0]).toBe("");
  });

  it("katman zamanı anahtarları ve çizimleri ana zamana taşır", () => {
    let doc = scene();
    doc = setLayerTiming(doc, "mouth", { offset: 2, speed: 1 }).apply(doc);
    doc = setLayerTiming(doc, "arm", { offset: 1, speed: 1 }).apply(doc);
    const [mouth, arm] = exposureSheet(doc).columns;
    expect(text(mouth?.cells ?? [])).toBe("A | | | | B | A |");
    expect(text(arm?.cells ?? [])).toBe(". ◆ . . . ◆ . . .");
  });
});
