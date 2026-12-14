import {
  evaluate,
  findLayer,
  flattenLayers,
  setBoneValues,
  type ResolvedVectorLayer,
} from "@kare/core";
import { serializeJson, readJson } from "@kare/io";
import { describe, expect, it } from "vitest";
import { EXAMPLES } from "../src/examples";
import { bouncingBallExample } from "../src/examples/bouncingBall";
import { cameraPanExample } from "../src/examples/cameraPan";
import { candleFlameExample } from "../src/examples/candleFlame";
import { catTailExample } from "../src/examples/catTail";
import { dressUpExample } from "../src/examples/dressUp";
import { headTurnExample } from "../src/examples/headTurn";
import { talkingHeadExample } from "../src/examples/talkingHead";
import { wavingArmExample } from "../src/examples/wavingArm";

function noseX(doc: ReturnType<typeof headTurnExample>, frame: number): number {
  const face = evaluate(doc, frame).layers.find(
    (l): l is ResolvedVectorLayer => l.kind === "vector",
  );
  const nose = face?.shapes[5]?.contours[0]?.points[1];
  if (!nose) throw new Error("burun yok");
  return nose.x;
}

describe("Head Turn örneği", () => {
  it("geçerli bir doküman; kaydedilip aynen açılır", () => {
    const doc = headTurnExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
  });

  it("kadran sağa çevrilince yüz sağa, sola çevrilince sola döner", () => {
    const doc = headTurnExample();
    const controls = doc.layers.find((l) => l.type === "bone");
    const dial = controls?.type === "bone" ? controls.bones[0] : undefined;
    if (!controls || !dial || !findLayer(doc, controls.id)) throw new Error("kadran yok");
    const turned = (angle: number) =>
      setBoneValues(doc, controls.id, dial.id, { angle }, 200, "Dial", "linear").apply({
        ...doc,
        meta: { ...doc.meta, duration: 300 },
      });
    const center = noseX(doc, 0);
    expect(noseX(turned(45), 200)).toBeGreaterThan(center + 50);
    expect(noseX(turned(-45), 200)).toBeLessThan(center - 50);
    // Ana animasyonda 36. karede sağa dönük.
    expect(noseX(doc, 36)).toBeGreaterThan(center + 50);
  });
});

describe("Bouncing Ball örneği", () => {
  it("top tepeden yavaş başlayarak düşer, yerde ezilir, kaydedilip aynen açılır", () => {
    const doc = bouncingBallExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const ball = (frame: number) => {
      const layer = evaluate(doc, frame).layers.find(
        (l) =>
          l.kind === "vector" && l.shapes.length === 1 && l.shapes[0]?.style.fill === "#ffc83d",
      );
      if (!layer || layer.kind !== "vector") throw new Error("top yok");
      return layer.transform;
    };
    expect(ball(0).y).toBeCloseTo(-520, 6);
    expect(ball(12)).toMatchObject({ y: 0 });
    expect(ball(12).scaleY).toBeLessThan(1);
    // Ease-in: ilk yarıda yolun yarısından azı alınır.
    expect(ball(5).y).toBeLessThan(-520 + (520 - 60) / 2);
    const keys = Object.values(doc.animation.layers)[0]?.y?.keys;
    expect(keys?.[0]).toMatchObject({ frame: 0, interpolation: "ease-in" });
  });
});

describe("Waving Arm örneği", () => {
  it("ön kol iki yana sallanır; esnek bağlı kol çizimi kemiklerle bükülür", () => {
    const doc = wavingArmExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const arm = (frame: number) => {
      const layer = evaluate(doc, frame).layers.find(
        (l): l is ResolvedVectorLayer => l.kind === "vector" && l.boneWeights.size > 0,
      );
      const tip = layer?.shapes[0]?.contours[0]?.points[11];
      if (!tip) throw new Error("kol yok");
      return tip;
    };
    expect(arm(8).x).not.toBeCloseTo(arm(16).x, 0);
    expect(arm(0)).toEqual(arm(1));
  });
});

describe("örnek listesi", () => {
  it("her örneğin Help menüsünde bir eylemi var", () => {
    expect(EXAMPLES.map((e) => e.title)).toEqual([
      "Bouncing Ball",
      "Candle Flame",
      "Waving Arm",
      "Head Turn",
      "Talking Head",
      "Dress Up",
      "Cat Tail",
      "Camera Pan",
    ]);
  });
});

describe("Camera Pan örneği", () => {
  it("geçerli bir doküman; uzak katman yakın olandan az kayar, başlık sabit", () => {
    const doc = cameraPanExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const x = (id: string, frame: number) =>
      evaluate(doc, frame).layers.find((l) => l.id === id)?.matrix[4] ?? NaN;
    const id = (name: string) => doc.layers.find((l) => l.name === name)?.id ?? "";
    const moved = (name: string) => x(id(name), 0) - x(id(name), 95);
    expect(moved("Far hills")).toBeGreaterThan(0);
    expect(moved("Trees")).toBeGreaterThan(moved("Far hills"));
    expect(moved("Grass")).toBeGreaterThan(moved("Trees"));
    expect(moved("Title")).toBeCloseTo(0);
  });
});

describe("Candle Flame örneği", () => {
  it("12 çizim ikişer karede bir değişir; adları kare numarasıyla aynı; kaydedilip aynen açılır", () => {
    const doc = candleFlameExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const flame = doc.layers.find((l) => l.type === "switch");
    if (flame?.type !== "switch") throw new Error("alev yok");
    expect(flame.children.map((c) => c.name)).toEqual(
      // 1. kareden başlar (0. kare kurulum karesi, v2.27): Frame 1, Frame 3… Frame 23.
      Array.from({ length: 12 }, (_, i) => `Frame ${1 + i * 2}`),
    );
    // Her karede tek bir alev çizimi görünür: 4. karede 3. karenin çizimi.
    const shown = (frame: number) => {
      const layers = evaluate(doc, frame).layers.filter(
        (l) => l.kind === "vector" && l.visible && l.shapes[0]?.style.fill === "#ff9f1c",
      );
      expect(layers).toHaveLength(1);
      return layers[0]?.id;
    };
    expect(shown(4)).toBe(flame.children[1]?.id);
    expect(shown(24)).toBe(flame.children[11]?.id);
    expect(shown(1)).not.toBe(shown(3));
  });
});

describe("Talking Head örneği", () => {
  it("ağız on Preston Blair şekliyle metinden anahtarlanır; kaydedilip aynen açılır", () => {
    const doc = talkingHeadExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const mouth = doc.layers.find((l) => l.type === "switch");
    if (mouth?.type !== "switch") throw new Error("ağız yok");
    expect(mouth.children).toHaveLength(10);
    const keys = doc.animation.switches[mouth.id]?.keys ?? [];
    expect(keys.length).toBeGreaterThan(10);
    // Her karede tek ağız görünür; başta dinlenme ağzı, konuşurken başka şekiller.
    const shown = (frame: number) => {
      const visible = evaluate(doc, frame).layers.filter(
        (l) => l.visible && mouth.children.some((c) => c.id === l.id),
      );
      expect(visible).toHaveLength(1);
      return mouth.children.find((c) => c.id === visible[0]?.id)?.name;
    };
    expect(shown(0)).toBe("rest");
    const names = new Set(Array.from({ length: 84 }, (_, i) => shown(12 + i)));
    expect(names.size).toBeGreaterThan(4);
  });
});

describe("Dress Up örneği", () => {
  it("üç kostüm Shirt ve Hat switch'lerinde farklı çizim gösterir; kaydedilip aynen açılır", () => {
    const doc = dressUpExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const character = doc.layers[0];
    if (character?.type !== "group" || !character.skins) throw new Error("karakter yok");
    expect(character.skins.map((s) => s.name)).toEqual(["Casual", "Party", "Plain"]);
    const wearing = (skinId: string | undefined) => {
      const worn = { ...doc, layers: [{ ...character, activeSkin: skinId }] };
      const ids = new Set(
        evaluate(worn, 5)
          .layers.filter((l) => l.visible)
          .map((l) => l.id),
      );
      return [...flattenLayers(character.children)]
        .map((e) => e.layer)
        .filter((l) => l.type === "vector" && ids.has(l.id))
        .map((l) => l.name)
        .sort();
    };
    expect(wearing(character.skins[0]?.id)).toEqual(["Blue", "Body", "Cap"]);
    expect(wearing(character.skins[1]?.id)).toEqual(["Body", "Red", "Top hat"]);
    expect(wearing(character.skins[2]?.id)).toEqual(["Body", "No hat", "Striped"]);
  });
});

describe("Cat Tail örneği", () => {
  it("kuyruk kemiklerinde anahtar yok ama fizikle sallanır; kaydedilip aynen açılır", () => {
    const doc = catTailExample();
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    const rig = doc.layers[0];
    if (rig?.type !== "bone") throw new Error("iskelet yok");
    const tail = rig.bones.filter((b) => b.physics);
    expect(tail).toHaveLength(3);
    expect(tail.some((b) => doc.animation.bones[b.id])).toBe(false);
    const still: typeof doc = {
      ...doc,
      layers: [{ ...rig, bones: rig.bones.map(({ physics: _p, ...b }) => (void _p, b)) }],
    };
    const tip = (d: typeof doc, frame: number) => {
      const layer = evaluate(d, frame).layers.find(
        (l): l is ResolvedVectorLayer => l.kind === "vector" && l.boneWeights.size > 0,
      );
      const p = layer?.shapes[0]?.contours[0]?.points[9];
      if (!p) throw new Error("kuyruk yok");
      return p;
    };
    // Koşup durduktan sonra kuyruk fizik olmadan duracağı yerden belirgin biçimde sapar.
    const swing = Math.hypot(tip(doc, 24).x - tip(still, 24).x, tip(doc, 24).y - tip(still, 24).y);
    expect(swing).toBeGreaterThan(10);
    expect(tip(doc, 0)).toEqual(tip(still, 0));
  });
});
