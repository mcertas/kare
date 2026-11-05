import { describe, expect, it } from "vitest";
import {
  createDocument,
  createSwitchLayer,
  createVectorLayer,
  keySwitchFromCues,
  mouthLayers,
  mouthOf,
  parseLipSyncFile,
  timeTextMouths,
  wordMouths,
  type KareDocument,
} from "../src";

describe("ağız adları", () => {
  it("Preston Blair adları ve eş anlamlılar, büyük/küçük harf önemsiz", () => {
    expect(mouthOf("ai")).toBe("AI");
    expect(mouthOf(" MBP ")).toBe("MBP");
    expect(mouthOf("Rest")).toBe("rest");
    expect(mouthOf("closed")).toBe("MBP");
    expect(mouthOf("smile")).toBeNull();
    const kids = [
      { ...createVectorLayer("rest"), id: "r" },
      { ...createVectorLayer("AI"), id: "a" },
      { ...createVectorLayer("Hat"), id: "h" },
    ];
    expect([...mouthLayers(kids)]).toEqual(
      expect.arrayContaining([
        ["AI", "a"],
        ["rest", "r"],
      ]),
    );
  });
});

describe("metinden fonemler", () => {
  it("kelimeler ağız şekillerine çevrilir", () => {
    expect(wordMouths("Mama")).toEqual(["MBP", "AI", "MBP", "AI"]);
    expect(wordMouths("hello")).toEqual(["E", "L", "O"]);
    expect(wordMouths("food")).toEqual(["FV", "U", "etc"]);
    expect(wordMouths("we")).toEqual(["WQ", "E"]);
  });

  it("sese göre zamanlanır: sessizlik rest, sesli kareler sırayla", () => {
    // 0–4 sessiz, 5–24 sesli, 25–29 sessiz.
    const levels = Array.from({ length: 30 }, (_, f) => (f >= 5 && f < 25 ? 1 : 0));
    const cues = timeTextMouths("mama", levels, 30, { minHold: 1 });
    expect(cues[0]).toEqual({ frame: 0, mouth: "rest" });
    expect(cues[1]).toEqual({ frame: 5, mouth: "MBP" });
    expect(cues.map((c) => c.mouth)).toEqual(["rest", "MBP", "AI", "MBP", "AI", "rest"]);
    expect(cues.at(-1)?.frame).toBe(25);
    // Ses yokken eşit aralıkla.
    const even = timeTextMouths("mama", null, 8, { minHold: 1 });
    expect(even.map((c) => c.frame)).toEqual([0, 2, 4, 6, 8]);
  });
});

describe("lip-sync dosyaları", () => {
  it("Moho / Papagayo switch dosyası", () => {
    const result = parseLipSyncFile("MohoSwitch1\n1 rest\n5 MBP\n9 AI\n12 smile\n", 24);
    expect(result?.cues).toEqual([
      { frame: 0, mouth: "rest" },
      { frame: 4, mouth: "MBP" },
      { frame: 8, mouth: "AI" },
    ]);
    expect(result?.skipped).toEqual(["smile"]);
  });

  it("Rhubarb TSV ve JSON (harfler Preston Blair'e)", () => {
    const tsv = parseLipSyncFile("0.00\tX\n0.50\tA\n1.00\tD\n", 24);
    expect(tsv?.cues).toEqual([
      { frame: 0, mouth: "rest" },
      { frame: 12, mouth: "MBP" },
      { frame: 24, mouth: "AI" },
    ]);
    const json = parseLipSyncFile(
      JSON.stringify({
        mouthCues: [
          { start: 0, end: 0.2, value: "X" },
          { start: 0.25, value: "E" },
        ],
      }),
      24,
    );
    expect(json?.cues).toEqual([
      { frame: 0, mouth: "rest" },
      { frame: 6, mouth: "O" },
    ]);
    expect(parseLipSyncFile("not a lip sync file", 24)).toBeNull();
    expect(parseLipSyncFile("{bad json", 24)).toBeNull();
  });
});

describe("switch'e anahtarlama", () => {
  function doc(): KareDocument {
    const mouth = {
      ...createSwitchLayer("Mouth", [
        { ...createVectorLayer("rest"), id: "rest" },
        { ...createVectorLayer("AI"), id: "ai" },
        { ...createVectorLayer("MBP"), id: "mbp" },
      ]),
      id: "mouth",
    };
    return { ...createDocument(), layers: [mouth] };
  }

  it("ağızlar adlarıyla anahtarlanır; olmayan şekil yakınıyla; başlangıç karesinden", () => {
    const base = doc();
    const { command, count, missing } = keySwitchFromCues(
      base,
      "mouth",
      [
        { frame: 0, mouth: "rest" },
        { frame: 3, mouth: "O" },
        { frame: 6, mouth: "MBP" },
      ],
      10,
    );
    const d = command.apply(base);
    expect(d.animation.switches.mouth?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, "mbp"],
      [10, "rest"],
      [13, "ai"],
      [16, "mbp"],
    ]);
    expect(count).toBe(3);
    expect(missing).toEqual(["O"]);
    expect(command.revert(d)).toEqual(base);
  });
});
